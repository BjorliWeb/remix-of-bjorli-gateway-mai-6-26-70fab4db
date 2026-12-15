import { describe, expect, it } from 'vitest';
import { editorStatus, INVITE_VALID_MS, inviteFoodEditor, type FoodInviteDeps, type InviteAuthUser } from '../../../supabase/functions/_shared/foodInvite';
import type { DeliveryMode } from '../../../supabase/functions/_shared/deliveryEnvironment';

const NOW = Date.parse('2026-12-15T12:00:00Z');

/** In-memory Auth + user_roles with a recorded outbox: nothing here can send real email. */
function fakeAuth(mode: DeliveryMode, users: InviteAuthUser[] = [], options: { failDelivery?: boolean; failRole?: boolean } = {}) {
  const roles = new Set<string>();
  const outbox: string[] = [];
  const simulated: string[] = [];
  let next = 1;
  const upsertInvited = (email: string) => {
    let user = users.find((u) => u.email === email);
    if (!user) { user = { id: `user-${next++}`, email, email_confirmed_at: null }; users.push(user); }
    user.invited_at = new Date(NOW).toISOString();
    return user;
  };
  const deps: FoodInviteDeps = {
    mode, now: () => NOW,
    findUserByEmail: async (email) => users.find((u) => u.email === email) ?? null,
    hasFoodRole: async (id) => roles.has(id),
    grantFoodRole: async (id) => { if (options.failRole) return false; roles.add(id); return true; },
    sendInvite: async (email) => { if (options.failDelivery) return null; outbox.push(email); return upsertInvited(email); },
    prepareSimulatedInvite: async (email) => { simulated.push(email); return upsertInvited(email); },
  };
  return { deps, roles, outbox, simulated, users };
}

describe('food editor invitations – email gate', () => {
  it('sends nothing outside the identified production backend', async () => {
    const auth = fakeAuth('simulated');
    const result = await inviteFoodEditor(auth.deps, 'Ny.Redaktor@example.test');
    expect(result).toMatchObject({ outcome: 'invited', delivery: 'simulated', http: 201 });
    expect(auth.outbox).toEqual([]);
    expect(auth.simulated).toEqual(['ny.redaktor@example.test']);
    expect(auth.roles.has(result.userId!)).toBe(true);
  });

  it('hands a new invitation to Auth for delivery only in live mode', async () => {
    const auth = fakeAuth('live');
    const result = await inviteFoodEditor(auth.deps, 'ny@example.test');
    expect(result).toMatchObject({ outcome: 'invited', delivery: 'email' });
    expect(auth.outbox).toEqual(['ny@example.test']);
    expect(auth.simulated).toEqual([]);
  });
});

describe('food editor invitations – rules', () => {
  it('never sends a link to an existing confirmed account; only the role is added', async () => {
    const auth = fakeAuth('live', [{ id: 'old', email: 'eksisterende@example.test', email_confirmed_at: '2026-01-01T00:00:00Z', last_sign_in_at: '2026-12-01T00:00:00Z' }]);
    const result = await inviteFoodEditor(auth.deps, 'eksisterende@example.test');
    expect(result).toMatchObject({ outcome: 'existing_account_role_granted', delivery: 'none', userId: 'old' });
    expect(auth.outbox).toEqual([]);
    expect(await inviteFoodEditor(auth.deps, 'eksisterende@example.test')).toMatchObject({ outcome: 'already_editor', delivery: 'none' });
  });

  it('does not send a second email for a still-valid invitation (double invite)', async () => {
    const auth = fakeAuth('live');
    await inviteFoodEditor(auth.deps, 'to@example.test');
    const again = await inviteFoodEditor(auth.deps, 'to@example.test');
    expect(again).toMatchObject({ outcome: 'already_invited', delivery: 'none' });
    expect(auth.outbox).toEqual(['to@example.test']);
  });

  it('sends a new link on explicit resend and after expiry', async () => {
    const auth = fakeAuth('live', [{ id: 'exp', email: 'utlopt@example.test', email_confirmed_at: null,
      invited_at: new Date(NOW - INVITE_VALID_MS - 1000).toISOString() }]);
    expect(editorStatus(auth.users[0], NOW)).toBe('invitation_expired');
    const expired = await inviteFoodEditor(auth.deps, 'utlopt@example.test');
    expect(expired).toMatchObject({ outcome: 'invitation_resent', delivery: 'email', userId: 'exp' });
    expect(editorStatus(auth.users[0], NOW)).toBe('invited');
    const resend = await inviteFoodEditor(auth.deps, 'utlopt@example.test', { resend: true });
    expect(resend.outcome).toBe('invitation_resent');
    expect(auth.outbox).toEqual(['utlopt@example.test', 'utlopt@example.test']);
  });

  it('leaves no access behind when delivery fails', async () => {
    const auth = fakeAuth('live', [], { failDelivery: true });
    const result = await inviteFoodEditor(auth.deps, 'feil@example.test');
    expect(result).toMatchObject({ outcome: 'delivery_failed', delivery: 'none', http: 502 });
    expect(auth.roles.size).toBe(0);
  });

  it('reports a failed role assignment instead of claiming success', async () => {
    const auth = fakeAuth('simulated', [], { failRole: true });
    expect(await inviteFoodEditor(auth.deps, 'rolle@example.test')).toMatchObject({ outcome: 'role_assignment_failed', http: 500 });
  });

  it('classifies editor status without treating an unconfirmed account as active', () => {
    expect(editorStatus({ id: 'a', email_confirmed_at: '2026-12-01', last_sign_in_at: '2026-12-02' }, NOW)).toBe('active');
    expect(editorStatus({ id: 'b', email_confirmed_at: '2026-12-01', last_sign_in_at: null }, NOW)).toBe('confirmed_never_signed_in');
    expect(editorStatus({ id: 'c', email_confirmed_at: null, invited_at: null }, NOW)).toBe('invitation_expired');
  });
});
