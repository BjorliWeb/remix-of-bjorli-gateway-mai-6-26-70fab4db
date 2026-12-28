// Scheduled choice of images for webcam 6 and 7 (webcam.io P4dKmP, two lenses).
//
// pg_cron calls this every 5 minutes (see migrations/*_webcams.sql). It checks new
// frames and stores the address of the approved ones. The images stay at webcam.io.
// A wrong lens, an uncertain frame or an error keeps the image already approved.

import jpeg from 'npm:jpeg-js@0.4.4';
import { adminClient } from '../_shared/db.ts';
import { classify, extractFeatures } from '../_shared/webcam/leftLens.ts';
import { LEFT_TEMPLATE, RIGHT_TEMPLATE } from '../_shared/webcam/leftLensTemplates.ts';
import { classifyLeft, classifyRight, rightFeaturesFromImage } from '../_shared/webcam/rightLens.ts';
import { captureTime, parseFrames, selectImages, type Analysis, type Cam, type Frame } from '../_shared/webcam/select.ts';

const MINUTE = 60_000;
const TICKET_TTL_MS = 2 * MINUTE;
const LOOKBACK_MS = 180 * MINUTE;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function fetchFrames(): Promise<Frame[]> {
  // The API takes base64 timestamps. UTC avoids doubt when clocks change.
  const time = (ms: number) => btoa(`${new Date(ms).toISOString().replace('T', ' ').slice(0, 19)} +0000`);
  const url = new URL('https://webcam.io/api/webcams/P4dKmP/images.json');
  url.search = new URLSearchParams({
    from: time(Date.now() - LOOKBACK_MS),
    mode: '0',
    to: time(Date.now() + 5 * MINUTE),
  }).toString();
  const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`source_http_${res.status}`);
  return parseFrames(await res.json());
}

/** Downloads one frame and runs both lens filters. `checks` collects the scores for troubleshooting. */
async function analyse(frame: Frame, checks: unknown[]): Promise<Analysis | null> {
  const res = await fetch(frame.url, { signal: AbortSignal.timeout(20_000) });
  if (res.status >= 500 || res.status === 429) throw new Error(`image_http_${res.status}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  const isJpeg = res.ok && (res.headers.get('content-type') ?? '').startsWith('image/jpeg');
  if (!isJpeg || bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) {
    checks.push({ key: frame.key, unusable: res.status });
    return null;
  }

  let image: { data: Uint8Array; width: number; height: number };
  try {
    image = jpeg.decode(bytes, { useTArray: true, maxMemoryUsageInMB: 128 });
  } catch {
    checks.push({ key: frame.key, unusable: 'decode_failed' });
    return null;
  }

  const left = classify(extractFeatures(image.data, image.width, image.height), LEFT_TEMPLATE, RIGHT_TEMPLATE);
  const features = rightFeaturesFromImage(image.data, image.width, image.height);
  const right = classifyRight(features);
  // The September filter misses left-lens frames with snow on the roof, so either one may approve.
  if (!left.approved && classifyLeft(features)) Object.assign(left, { approved: true, reason: 'left_lens_edges' });
  checks.push({ key: frame.key, cam6: left, cam7: { ...right, ...features } });

  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const hash = Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
  return { hash, left: left.approved, right: right.approved };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);
  const presented = req.headers.get('x-webcam-refresh-token') ?? '';
  if (!/^[0-9a-f-]{36}$/.test(presented)) return json({ error: 'forbidden' }, 403);

  // Consumes the one-time ticket the database issued for this call.
  const db = adminClient();
  const { data: job, error: ticketError } = await db
    .from('webcam_job')
    .update({ ticket: crypto.randomUUID(), ticket_at: new Date(0).toISOString() })
    .eq('ticket', presented)
    .gt('ticket_at', new Date(Date.now() - TICKET_TTL_MS).toISOString())
    .select('cursor_key, error_count')
    .maybeSingle();
  if (ticketError) console.error(`ticket check failed: ${ticketError.message}`);
  if (!job) return json({ error: 'forbidden' }, 403);

  const checks: unknown[] = [];
  const finish = async (patch: Record<string, unknown>, lastError: string | null) => {
    if (lastError) console.error(`refresh-webcams: ${lastError}`);
    const { error } = await db
      .from('webcam_job')
      .update({
        ...patch,
        ...(checks.length ? { last_checks: checks } : {}),
        checked_at: new Date().toISOString(),
        last_error: lastError,
        error_count: lastError ? job.error_count + 1 : 0,
      })
      .eq('id', true);
    if (error) console.error(`job update failed: ${error.message}`);
    return json({ checks, error: lastError });
  };

  try {
    const { data: rows, error } = await db.from('webcam_image').select('cam, frame_key, image_hash');
    if (error) throw new Error(`read_failed: ${error.message}`);
    const current = (cam: Cam) => rows.find((r) => r.cam === cam) ?? null;

    const { images, cursor, errors } = await selectImages(
      await fetchFrames(),
      job.cursor_key,
      { 6: current(6), 7: current(7) },
      (frame) => analyse(frame, checks),
    );

    for (const [cam, { frame, hash }] of Object.entries(images)) {
      const captured = captureTime(frame);
      const { error: storeError } = await db.from('webcam_image').upsert({
        cam: Number(cam),
        frame_key: frame.key,
        image_url: frame.url,
        image_hash: hash,
        captured_at: (captured ?? new Date()).toISOString(),
        time_source: captured ? 'captured' : 'fetched',
      });
      if (storeError) throw new Error(`store_failed: ${storeError.message}`);
    }
    return await finish({ cursor_key: cursor }, errors[0] ?? null);
  } catch (e) {
    return await finish({}, (e instanceof Error ? e.message : 'unknown_error').slice(0, 200));
  }
});
