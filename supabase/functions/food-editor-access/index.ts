import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.25.76';
import { deliveryMode } from '../_shared/deliveryEnvironment.ts';
import { editorStatus, inviteFoodEditor, type InviteAuthUser } from '../_shared/foodInvite.ts';

// The recipient lands on the scanner-safe acceptance page; see auth-email-hook inviteLink().
const INVITE_REDIRECT = 'https://bjorli.no/admin/invitasjon/';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});
const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('list') }),
  z.object({ action: z.literal('invite'), email: z.string().email().max(254), resend: z.boolean().optional() }),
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

  const listAll = async (): Promise<InviteAuthUser[] | null> => {
    const { data, error } = await service.auth.admin.listUsers({ page: 1, perPage: 1000 });
    return error ? null : data.users;
  };

  if (parsed.data.action === 'list') {
    const { data: roles, error } = await service.from('user_roles').select('user_id').eq('role', 'food_editor');
    if (error) return json({ error: 'list_failed' }, 500);
    const users = await listAll();
    if (!users) return json({ error: 'list_failed' }, 500);
    const byId = new Map(users.map((user) => [user.id, user]));
    const now = Date.now();
    const editors = await Promise.all((roles ?? []).map(async (row) => {
      const user = byId.get(row.user_id);
      const { data: factors } = await service.auth.admin.mfa.listFactors({ userId: row.user_id });
      return {
        userId: row.user_id,
        email: user?.email ?? null,
        status: user ? editorStatus(user, now) : 'invitation_expired',
        mfa: (factors?.factors ?? []).some((factor: { status: string }) => factor.status === 'verified'),
      };
    }));
    return json({ editors, delivery: deliveryMode(Deno.env.get('SUPABASE_URL')) });
  }
  if (parsed.data.action === 'invite') {
    const mode = deliveryMode(Deno.env.get('SUPABASE_URL'));
    const result = await inviteFoodEditor({
      mode,
      now: Date.now,
      findUserByEmail: async (email) => (await listAll())?.find((user) => user.email?.toLowerCase() === email) ?? null,
      hasFoodRole: async (userId) => {
        const { data } = await service.from('user_roles').select('id').eq('user_id', userId).eq('role', 'food_editor');
        return (data?.length ?? 0) > 0;
      },
      grantFoodRole: async (userId) => {
        const { error } = await service.from('user_roles').upsert({ user_id: userId, role: 'food_editor' }, { onConflict: 'user_id,role' });
        return !error;
      },
      // Live only: Auth sends the personal, time-limited invitation through auth-email-hook.
      sendInvite: async (email) => {
        const { data, error } = await service.auth.admin.inviteUserByEmail(email, {
          redirectTo: INVITE_REDIRECT, data: { invited_as: 'food_editor' },
        });
        if (error || !data.user) { console.error('[food-invite] delivery failed', error?.status ?? 'no_user'); return null; }
        return data.user;
      },
      // Draft/test/unidentified backend: same invited account, but generateLink never sends email
      // and the link itself is discarded here, never returned or logged.
      prepareSimulatedInvite: async (email) => {
        const { data, error } = await service.auth.admin.generateLink({
          type: 'invite', email, options: { redirectTo: INVITE_REDIRECT, data: { invited_as: 'food_editor' } },
        });
        if (error || !data.user) return null;
        console.log('[food-invite] simulated invitation, no email sent', data.user.id);
        return data.user;
      },
    }, parsed.data.email, { resend: parsed.data.resend });
    return json({ outcome: result.outcome, delivery: result.delivery, userId: result.userId }, result.http);
  }
  const { error } = await service.from('user_roles').delete().eq('user_id', parsed.data.userId).eq('role', 'food_editor');
  if (error) return json({ error: 'revoke_failed' }, 500);
  return json({ revoked: true, preservedOtherRoles: true });
});
