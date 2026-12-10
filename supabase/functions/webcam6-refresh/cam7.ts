// Webcam 7 = RIGHT lens of webcam.io P4dKmP. Processes every new frame in the
// list webcam 6 already fetched (not just the newest), using its own state row
// (webcam7_state) and its own storage prefix (webcam6/cam7/). Webcam 6 state is
// never read or written here.
import jpeg from 'npm:jpeg-js@0.4.4';
import { classify, extractFeatures } from './lensFilter.ts';
import { LEFT_TEMPLATE, RIGHT_TEMPLATE } from './templates.ts';
import { classifyRight, extractPole } from '../_shared/webcam7/rightLens.ts';
import { runBatch, type Cam7State, type Outcome, type SourceItem } from '../_shared/webcam7/processor.ts';

const BUCKET = 'webcam6';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

interface Src extends SourceItem { localTime: string }

async function sha256Hex(buf: Uint8Array) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', buf as BufferSource));
  return Array.from(h, (b) => b.toString(16).padStart(2, '0')).join('');
}

// deno-lint-ignore no-explicit-any
export async function runCam7(db: any, list: Src[], newest: { key: string; bytes: Uint8Array } | null,
  captureTime: (s: Src) => Date | null) {
  const { data: row, error } = await db.from('webcam7_state').select('*').eq('id', true).single();
  if (error || !row) throw new Error('cam7_state_unavailable');

  const state: Cam7State = {
    cursorKey: row.cursor_key,
    doneKeys: row.done_keys ?? [],
    retry: Array.isArray(row.retry) ? row.retry : [],
    current: row.current_path && row.current_hash && row.current_key
      ? { key: row.current_key, hash: row.current_hash, path: row.current_path,
          capturedAt: row.current_captured_at, timeSource: row.current_time_source === 'captured' ? 'captured' : 'fetched' }
      : null,
    previous: null,
  };
  const byKey = new Map(list.map((s) => [s.key, s]));
  let rejections = 0, errors = 0, lastError: string | null = null;

  const process = async (it: SourceItem): Promise<Outcome> => {
    let bytes: Uint8Array;
    if (newest && newest.key === it.key) bytes = newest.bytes;
    else {
      const r = await fetch(it.url, { signal: AbortSignal.timeout(20_000) });
      if (r.status >= 500 || r.status === 429) return { kind: 'transient_error', error: `image_http_${r.status}` };
      if (!r.ok) return { kind: 'permanent_error', error: `image_http_${r.status}` };
      if (!(r.headers.get('content-type') ?? '').startsWith('image/jpeg')) return { kind: 'permanent_error', error: 'image_not_jpeg' };
      bytes = new Uint8Array(await r.arrayBuffer());
    }
    if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) return { kind: 'permanent_error', error: 'image_size_invalid' };
    const hash = await sha256Hex(bytes);
    const d = jpeg.decode(bytes, { useTArray: true, maxMemoryUsageInMB: 256 });
    const feat = extractFeatures(d.data, d.width, d.height);
    const base = classify(feat, LEFT_TEMPLATE, RIGHT_TEMPLATE);
    const pole = extractPole(d.data, d.width, d.height);
    const dec = classifyRight({ scoreLeft: base.scoreLeft, scoreRight: base.scoreRight, roofRatio: feat.roofRatio,
      meanLuma: feat.meanLuma, poleX: pole.poleX, poleContrast: pole.poleContrast });
    if (!dec.approved) return { kind: 'not_right', hash, reason: dec.reason };
    if (state.current && (hash === state.current.hash || it.key <= state.current.key)) {
      return { kind: 'right', hash, path: state.current.path, capturedAt: state.current.capturedAt, timeSource: state.current.timeSource };
    }
    const path = `cam7/${it.key.replace('/', '-')}-${hash.slice(0, 12)}.jpg`;
    // Upload BEFORE state points at it.
    const { error: upErr } = await db.storage.from(BUCKET).upload(path, bytes, {
      contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' });
    if (upErr && !/exists/i.test(upErr.message)) return { kind: 'transient_error', error: 'upload_failed' };
    const src = byKey.get(it.key);
    const at = src ? captureTime(src) : null;
    return { kind: 'right', hash, path, capturedAt: (at ?? new Date()).toISOString(), timeSource: at ? 'captured' : 'fetched' };
  };

  const oldPrevious: string | null = row.previous_path;
  const { state: next, effects } = await runBatch(list, state, Date.now(), async (it) => {
    const out = await process(it);
    if (out.kind === 'not_right') rejections++;
    if (out.kind === 'transient_error' || out.kind === 'permanent_error') { errors++; lastError = out.error; }
    return out;
  });
  const published = effects.filter((e) => e.effect === 'published').length;
  const changed = next.current?.path !== state.current?.path;
  const result = effects.length === 0 ? 'unchanged' : published ? 'published' : effects[effects.length - 1].effect;

  await db.from('webcam7_state').update({
    cursor_key: next.cursorKey,
    done_keys: next.doneKeys,
    retry: next.retry,
    current_key: next.current?.key ?? null,
    current_hash: next.current?.hash ?? null,
    current_path: next.current?.path ?? null,
    current_captured_at: next.current?.capturedAt ?? null,
    current_time_source: next.current?.timeSource ?? null,
    previous_path: changed ? (state.current?.path ?? null) : oldPrevious,
    last_checked_at: new Date().toISOString(),
    last_result: result,
    last_error: lastError,
    approvals_total: (row.approvals_total ?? 0) + published,
    rejections_total: (row.rejections_total ?? 0) + rejections,
    errors_total: (row.errors_total ?? 0) + errors,
  }).eq('id', true);

  // Keep current + previous; remove files that are neither (incl. superseded uploads in this batch).
  if (changed) {
    const keep = new Set([next.current?.path, state.current?.path].filter(Boolean));
    const { data: files } = await db.storage.from(BUCKET).list('cam7', { limit: 100 });
    const drop = (files ?? []).map((f: { name: string }) => `cam7/${f.name}`).filter((p: string) => !keep.has(p));
    if (drop.length) await db.storage.from(BUCKET).remove(drop);
  }
  return { result, effects };
}
