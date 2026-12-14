import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { verifyFoodDeployment } from '../_shared/foodDeployment.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) return json({ error: 'unauthorized' }, 401);
  let input: { revisionId?: unknown; buildJobId?: unknown };
  try { input = await req.json(); } catch { return json({ error: 'invalid_json' }, 400); }
  if (typeof input.revisionId !== 'string' || !UUID.test(input.revisionId)
    || typeof input.buildJobId !== 'string' || !UUID.test(input.buildJobId)) {
    return json({ error: 'invalid_revision' }, 400);
  }
  const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: claims, error: claimsError } = await userClient.auth.getClaims(authHeader.slice(7));
  if (claimsError || !claims?.claims?.sub) return json({ error: 'unauthorized' }, 401);
  const { data: allowed, error: accessError } = await userClient.rpc('can_manage_food');
  if (accessError || allowed !== true) return json({ error: 'mfa_required_or_forbidden' }, 403);
  const service = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: state, error: stateError } = await service.from('food_publish_state').select('*').eq('id', true).single();
  if (stateError || !state) return json({ error: 'state_unavailable' }, 500);
  if (state.active_revision_id === input.revisionId && state.status === 'published') {
    return json({ status: 'published', revisionId: input.revisionId, repeated: true });
  }
  if (state.status !== 'publishing' || state.pending_revision_id !== input.revisionId
    || state.build_job_id !== input.buildJobId) return json({ error: 'not_pending_candidate' }, 409);

  const { data: revision, error: revisionError } = await service.from('food_revisions')
    .select('created_at').eq('id', input.revisionId).single();
  if (revisionError || !revision) return json({ error: 'revision_unavailable' }, 500);
  if (Date.now() - new Date(revision.created_at).getTime() > 30 * 60 * 1000) {
    await service.rpc('recover_expired_food_publish');
    return json({ status: 'failed', error: 'deploy_timeout' }, 504);
  }

  const backendUrl = new URL(Deno.env.get('SUPABASE_URL')!);
  const isolatedBackend = ['127.0.0.1', 'localhost', '::1'].includes(backendUrl.hostname);
  // The isolated draft uses a local static server as simulated Cloudflare.
  // Production has no fallback: FOOD_PUBLIC_SITE_URL must be explicitly configured.
  const origin = Deno.env.get('FOOD_PUBLIC_SITE_URL') ?? (isolatedBackend ? 'http://127.0.0.1:4173' : null);
  if (!origin) return json({ status: 'not_configured', pending: true }, 202);
  let result: Awaited<ReturnType<typeof verifyFoodDeployment>>;
  try {
    result = await verifyFoodDeployment({ origin, revisionId: input.revisionId });
  } catch {
    return json({ error: 'invalid_public_site_configuration' }, 500);
  }
  if (!result.ok) return json({ status: 'awaiting_deploy', checked: result.checked, failures: result.failures }, 202);

  const { data: completed, error: completeError } = await service.rpc('complete_food_publish', {
    p_revision_id: input.revisionId, p_build_job_id: input.buildJobId, p_success: true,
    p_content_sha256: null, p_error: null,
  });
  if (completeError) return json({ error: 'activation_failed' }, 500);
  if (completed !== true) return json({ error: 'candidate_state_changed' }, 409);
  return json({ status: 'published', revisionId: input.revisionId, checked: result.checked });
});
