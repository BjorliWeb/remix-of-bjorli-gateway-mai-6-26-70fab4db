// Public and read-only: the approved image for webcam 6 and 7.
// Reads what refresh-webcams has stored. Never contacts webcam.io.

import { adminClient } from '../_shared/db.ts';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Content-Type': 'application/json',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'GET') return new Response('{"error":"method not allowed"}', { status: 405, headers });

  const { data, error } = await adminClient().from('webcam_image').select('cam, image_url, captured_at, time_source');
  if (error) {
    console.error(`webcam_image read failed: ${error.message}`);
    return new Response('{"error":"webcams_unavailable"}', { status: 502, headers });
  }

  const image = (cam: number) => {
    const row = data.find((r) => r.cam === cam);
    return row ? { imageUrl: row.image_url, capturedAt: row.captured_at, timeSource: row.time_source } : null;
  };
  return new Response(JSON.stringify({ 6: image(6), 7: image(7) }), {
    headers: { ...headers, 'Cache-Control': 'public, max-age=60' },
  });
});
