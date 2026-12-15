// Request a static rebuild of the public site after an editor publishes,
// edits or unpublishes an event in admin.
//
// - Editors only (admin/moderator), resolved server-side from user_roles.
// - The Cloudflare Pages deploy hook URL lives ONLY in the backend secret
//   CLOUDFLARE_DEPLOY_HOOK_URL. It is never returned or logged.
// - Inactive until that secret exists: returns { status: 'not_configured' }
//   (HTTP 200) so admin actions never fail because of the hook.
// - Fail-closed outside production: unless SUPABASE_URL is the production
//   project (deliveryEnvironment.ts) the hook is never called and the answer
//   is { status: 'simulated' }; the rebuild stays owed.
// - Durable queue in site_rebuild_state: every request marks a rebuild as
//   owed; at most one hook call per 60 s (atomic DB claim). Requests inside
//   the window are queued and re-flushed when it ends; hook failures keep the
//   rebuild owed (last_error/failed_attempts) and are retried on the next call.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { flushRebuild, markRebuildPending, REBUILD_THROTTLE_MS, type RebuildService } from '../_shared/siteRebuild.ts';
import { deliveryMode } from '../_shared/deliveryEnvironment.ts';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const REASONS = new Set(['publish', 'update', 'unpublish', 'retry', 'food_publish', 'food_rollback']);
const THROTTLE_MS = REBUILD_THROTTLE_MS;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) return json({ error: 'Unauthorized' }, 401);
  const userClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data: claims, error: claimsErr } = await userClient.auth.getClaims(
    authHeader.replace('Bearer ', ''),
  );
  if (claimsErr || !claims?.claims?.sub) return json({ error: 'Unauthorized' }, 401);

  const service = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  let reason = 'update';
  let revisionId: string | null = null;
  let buildJobId: string | null = null;
  try {
    const b = await req.json();
    if (b && typeof b.reason === 'string' && REASONS.has(b.reason)) reason = b.reason;
    if (b && typeof b.revisionId === 'string') revisionId = b.revisionId;
    if (b && typeof b.buildJobId === 'string') buildJobId = b.buildJobId;
  } catch {
    /* Event requests retain the historical default reason. */
  }
  const foodRequest = reason === 'food_publish' || reason === 'food_rollback';
  const { data: roleRows, error: roleErr } = await service
    .from('user_roles')
    .select('role')
    .eq('user_id', claims.claims.sub)
    .in('role', foodRequest ? ['admin', 'food_editor'] : ['admin', 'moderator']);
  if (roleErr || !roleRows || roleRows.length === 0) return json({ error: 'Forbidden' }, 403);

  if (foodRequest) {
    if (!revisionId || !buildJobId || !UUID.test(revisionId) || !UUID.test(buildJobId)) {
      return json({ error: 'invalid_food_candidate' }, 400);
    }
    const { data: foodAllowed, error: foodAccessError } = await userClient.rpc('can_manage_food');
    if (foodAccessError || foodAllowed !== true) return json({ error: 'mfa_required' }, 403);
    const { data: foodState, error: foodStateError } = await service.from('food_publish_state')
      .select('status,pending_revision_id,build_job_id').eq('id', true).single();
    if (foodStateError || foodState?.status !== 'publishing'
      || foodState.pending_revision_id !== revisionId || foodState.build_job_id !== buildJobId) {
      return json({ error: 'not_pending_food_candidate' }, 409);
    }
  } else {
    // Existing event behaviour is unchanged: current-session MFA, checked with
    // the caller's own JWT (never the service client) before anything is queued.
    const { data: mfaOk, error: mfaErr } = await userClient.rpc('has_current_editor_mfa');
    if (mfaErr || mfaOk !== true) return json({ error: 'mfa_required' }, 403);
  }

  // Durable queue: record that a rebuild is owed BEFORE any throttling, so
  // no change is dropped. Builds read data when they start, so any request
  // arriving after a claim simply leaves `pending` set for the next build.
  await markRebuildPending(service);
  const result = await flush(service, reason);
  if (result.status === 'queued') {
    // Wake again when the throttle window ends (no permanent poller).
    const wait = Math.max(1000, result.retryInMs ?? THROTTLE_MS);
    // deno-lint-ignore no-explicit-any
    (globalThis as any).EdgeRuntime?.waitUntil(
      new Promise((r) => setTimeout(r, wait)).then(() => flush(service, reason)),
    );
  }
  return json(result.body, result.http);
});

async function flush(service: RebuildService, reason: string) {
  return flushRebuild(service, reason, {
    hook: Deno.env.get('CLOUDFLARE_DEPLOY_HOOK_URL'),
    // Fail-closed: only the identified production backend may call the real hook.
    mode: deliveryMode(Deno.env.get('SUPABASE_URL')),
  });
}
