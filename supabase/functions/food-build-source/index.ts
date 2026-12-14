// Read-only source of the food revision for the static site build (Cloudflare Pages).
// The build has no service-role key; it authenticates with the FOOD_BUILD_TOKEN secret
// and receives the active (or pending candidate) revision plus short-lived signed media URLs.
// POST {action:"failed"} records a failed candidate build so the editor sees it.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/gi;
const MEDIA = /food-public:revisions\/[0-9a-f-]{36}\/([0-9a-f-]{36})\.(jpg|png|webp|pdf)/gi;

async function tokenOk(given: string | null): Promise<boolean> {
  const expected = Deno.env.get('FOOD_BUILD_TOKEN');
  if (!expected || expected.length < 32 || !given) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([given, expected].map((v) => crypto.subtle.digest('SHA-256', enc.encode(v))));
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let diff = 0; for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

const failedSchema = z.object({ action: z.literal('failed'), revisionId: z.string().uuid(), buildJobId: z.string().uuid(), error: z.string().max(500) });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (!(await tokenOk(req.headers.get('x-food-build-token')))) return json({ error: 'unauthorized' }, 401);
  const service = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  if (req.method === 'POST') {
    const parsed = failedSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'invalid_body', issues: parsed.error.flatten() }, 400);
    const { data, error } = await service.rpc('complete_food_publish', {
      p_revision_id: parsed.data.revisionId, p_build_job_id: parsed.data.buildJobId, p_success: false,
      p_content_sha256: null, p_error: parsed.data.error,
    });
    if (error) return json({ error: 'record_failed' }, 500);
    return json({ recorded: data === true });
  }
  if (req.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);

  let { data: state } = await service.from('food_publish_state').select('*').eq('id', true).single();
  if (!state) return json({ error: 'state_missing' }, 500);
  if (state.status === 'publishing' && state.pending_revision_id) {
    const { data: pending } = await service.from('food_revisions').select('created_at').eq('id', state.pending_revision_id).single();
    if (!pending || Date.now() - new Date(pending.created_at).getTime() > 30 * 60 * 1000) {
      await service.rpc('recover_expired_food_publish');
      state = (await service.from('food_publish_state').select('*').eq('id', true).single()).data;
      if (!state) return json({ error: 'state_missing' }, 500);
    }
  }
  const candidate = state.status === 'publishing' && !!state.pending_revision_id;
  const revisionId = candidate ? state.pending_revision_id : state.active_revision_id;
  if (!revisionId) return json({ error: 'missing_revision' }, 500);
  const { data: revision } = await service.from('food_revisions').select('id,content,status,build_job_id').eq('id', revisionId).single();
  if (!revision) return json({ error: 'revision_missing' }, 500);

  const ids = [...new Set([...JSON.stringify(revision.content).matchAll(MEDIA)].map((m) => m[1].toLowerCase()))].filter((id) => id.match(UUID));
  const media = [];
  if (ids.length) {
    const { data: rows, error } = await service.from('food_media').select('id,draft_path,mime_type,byte_size,sha256').in('id', ids);
    if (error) return json({ error: 'media_registry_read_failed' }, 500);
    for (const row of rows ?? []) {
      const { data: signed } = await service.storage.from('food-drafts').createSignedUrl(row.draft_path, 600);
      if (!signed?.signedUrl) return json({ error: 'media_sign_failed' }, 500);
      media.push({ id: row.id, mime_type: row.mime_type, byte_size: row.byte_size, sha256: row.sha256, url: signed.signedUrl });
    }
  }
  return json({ candidate, revisionId, revisionStatus: revision.status, buildJobId: candidate ? revision.build_job_id : null, content: revision.content, media });
});
