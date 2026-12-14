import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { verifyFoodTestAccessToken } from '../_shared/foodTestAccess.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const hostname = new URL(supabaseUrl).hostname;
  if (!['127.0.0.1', 'localhost', '::1'].includes(hostname)) return json({ error: 'only_available_in_isolated_draft' }, 404);
  let input: { token?: unknown; password?: unknown };
  try { input = await req.json(); } catch { return json({ error: 'invalid_json' }, 400); }
  if (typeof input.token !== 'string' || input.token.length > 4096
    || typeof input.password !== 'string' || input.password.length < 12 || input.password.length > 128) {
    return json({ error: 'invalid_request' }, 400);
  }
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const claims = await verifyFoodTestAccessToken(serviceKey, input.token);
  if (!claims) return json({ error: 'invalid_or_expired_link' }, 403);
  const service = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: userData, error: userError } = await service.auth.admin.getUserById(claims.sub);
  if (userError || userData.user.email !== 'food-editor@example.com') return json({ error: 'invalid_or_expired_link' }, 403);
  if (userData.user.app_metadata?.food_test_setup_nonce === claims.nonce) return json({ error: 'link_already_used' }, 410);

  // A fresh owner enrolment must not inherit an authenticator from an earlier test run.
  const { data: factors, error: factorError } = await service.auth.admin.mfa.listFactors({ userId: claims.sub });
  if (factorError) return json({ error: 'setup_failed' }, 500);
  for (const factor of factors?.factors ?? []) {
    const { error } = await service.auth.admin.mfa.deleteFactor({ userId: claims.sub, id: factor.id });
    if (error) return json({ error: 'setup_failed' }, 500);
  }
  const { error: updateError } = await service.auth.admin.updateUserById(claims.sub, {
    password: input.password,
    app_metadata: { ...userData.user.app_metadata, food_test_setup_nonce: claims.nonce },
  });
  if (updateError) return json({ error: 'setup_failed' }, 500);
  return json({ status: 'password_set', mfa: 'enroll_after_login' });
});
