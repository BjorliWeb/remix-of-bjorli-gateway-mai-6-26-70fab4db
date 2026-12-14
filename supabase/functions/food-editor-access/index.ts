import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.25.76';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});
const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('list') }),
  z.object({ action: z.literal('invite'), email: z.string().email().max(254) }),
  z.object({ action: z.literal('revoke'), userId: z.string().uuid() }),
]);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) return json({ error: 'unauthorized' }, 401);
  const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: claims, error: claimsError } = await userClient.auth.getClaims(authHeader.slice(7));
  if (claimsError || !claims?.claims?.sub) return json({ error: 'unauthorized' }, 401);
  // Only full admins with current MFA; food_editor is intentionally insufficient.
  const { data: admin, error: adminError } = await userClient.rpc('is_editor', { _role: 'admin' });
  if (adminError || admin !== true) return json({ error: 'mfa_required_or_forbidden' }, 403);
  let body: unknown;
  try { body = await req.json(); } catch { return json({ error: 'invalid_json' }, 400); }
  const parsed = Body.safeParse(body);
  if (!parsed.success) return json({ error: 'invalid_input', fields: parsed.error.flatten().fieldErrors }, 400);
  const service = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  if (parsed.data.action === 'list') {
    const { data: roles, error } = await service.from('user_roles').select('user_id').eq('role', 'food_editor');
    if (error) return json({ error: 'list_failed' }, 500);
    const { data: users, error: usersError } = await service.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (usersError) return json({ error: 'list_failed' }, 500);
    const byId = new Map(users.users.map((user) => [user.id, user.email]));
    return json({ editors: (roles ?? []).map((row) => ({ userId: row.user_id, email: byId.get(row.user_id) ?? null })) });
  }
  if (parsed.data.action === 'invite') {
    const email = parsed.data.email.toLowerCase();
    const existing = await service.auth.admin.listUsers({ page: 1, perPage: 1000 });
    let user = existing.data.users.find((item) => item.email?.toLowerCase() === email);
    if (!user) {
      // Isolated preview only: create a person-specific identity, but send no email.
      const created = await service.auth.admin.createUser({ email, email_confirm: true, user_metadata: { invited_as: 'food_editor' } });
      if (created.error || !created.data.user) return json({ error: 'invite_failed' }, 500);
      user = created.data.user;
    }
    const { error } = await service.from('user_roles').upsert({ user_id: user.id, role: 'food_editor' }, { onConflict: 'user_id,role' });
    if (error) return json({ error: 'role_assignment_failed' }, 500);
    return json({ userId: user.id, delivery: 'simulated_no_email', message: 'Simulert invitasjon registrert. Ingen e-post er sendt.' }, 201);
  }
  const { error } = await service.from('user_roles').delete().eq('user_id', parsed.data.userId).eq('role', 'food_editor');
  if (error) return json({ error: 'revoke_failed' }, 500);
  return json({ revoked: true, preservedOtherRoles: true });
});
