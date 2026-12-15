/**
 * Invitation rules for food editors (Node/Deno-safe, dependencies injected).
 *
 * - Real email only in mode 'live' (production positively identified, see
 *   deliveryEnvironment.ts). In 'simulated' mode the account is prepared the
 *   same way but no message leaves the backend.
 * - An invitation never opens an existing, confirmed account: such an account
 *   only gets the food_editor role, and its owner still signs in with their own
 *   password and MFA at /admin/login/. No link is sent to it.
 * - The role is granted only after the invitation was handed to Auth for
 *   delivery; a failed delivery leaves no access behind.
 * - A still-valid invitation is not sent twice unless the admin explicitly
 *   asks for a new one (resend), which also replaces an expired link.
 */
import type { DeliveryMode } from './deliveryEnvironment.ts';

/** Auth's default invite/OTP lifetime (GoTrue MAILER_OTP_EXP = 86400 s). */
export const INVITE_VALID_MS = 24 * 60 * 60 * 1000;

export interface InviteAuthUser {
  id: string;
  email?: string | null;
  email_confirmed_at?: string | null;
  invited_at?: string | null;
  last_sign_in_at?: string | null;
}

export interface FoodInviteDeps {
  mode: DeliveryMode;
  now: () => number;
  findUserByEmail: (email: string) => Promise<InviteAuthUser | null>;
  hasFoodRole: (userId: string) => Promise<boolean>;
  grantFoodRole: (userId: string) => Promise<boolean>;
  /** Live only: Auth creates/refreshes the invited user and sends the email. */
  sendInvite: (email: string) => Promise<InviteAuthUser | null>;
  /** Simulated only: prepares the same invited user without sending anything. */
  prepareSimulatedInvite: (email: string) => Promise<InviteAuthUser | null>;
}

export type InviteOutcome =
  | 'invited' | 'invitation_resent' | 'already_invited' | 'already_editor'
  | 'existing_account_role_granted' | 'delivery_failed' | 'role_assignment_failed';

export interface InviteResult {
  outcome: InviteOutcome;
  delivery: 'email' | 'simulated' | 'none';
  userId?: string;
  http: number;
}

export type EditorStatus = 'active' | 'confirmed_never_signed_in' | 'invited' | 'invitation_expired';

export function editorStatus(user: InviteAuthUser, now: number): EditorStatus {
  if (user.email_confirmed_at) return user.last_sign_in_at ? 'active' : 'confirmed_never_signed_in';
  const sent = user.invited_at ? Date.parse(user.invited_at) : NaN;
  return Number.isFinite(sent) && now - sent < INVITE_VALID_MS ? 'invited' : 'invitation_expired';
}

export async function inviteFoodEditor(deps: FoodInviteDeps, rawEmail: string, options: { resend?: boolean } = {}): Promise<InviteResult> {
  const email = rawEmail.trim().toLowerCase();
  const existing = await deps.findUserByEmail(email);

  if (existing?.email_confirmed_at) {
    if (await deps.hasFoodRole(existing.id)) return { outcome: 'already_editor', delivery: 'none', userId: existing.id, http: 200 };
    const granted = await deps.grantFoodRole(existing.id);
    return granted
      ? { outcome: 'existing_account_role_granted', delivery: 'none', userId: existing.id, http: 200 }
      : { outcome: 'role_assignment_failed', delivery: 'none', userId: existing.id, http: 500 };
  }

  if (existing && !options.resend && editorStatus(existing, deps.now()) === 'invited') {
    if (!(await deps.hasFoodRole(existing.id)) && !(await deps.grantFoodRole(existing.id))) {
      return { outcome: 'role_assignment_failed', delivery: 'none', userId: existing.id, http: 500 };
    }
    return { outcome: 'already_invited', delivery: 'none', userId: existing.id, http: 200 };
  }

  const user = deps.mode === 'live' ? await deps.sendInvite(email) : await deps.prepareSimulatedInvite(email);
  if (!user) return { outcome: 'delivery_failed', delivery: 'none', http: 502 };
  if (!(await deps.hasFoodRole(user.id)) && !(await deps.grantFoodRole(user.id))) {
    return { outcome: 'role_assignment_failed', delivery: deps.mode === 'live' ? 'email' : 'simulated', userId: user.id, http: 500 };
  }
  return {
    outcome: existing ? 'invitation_resent' : 'invited',
    delivery: deps.mode === 'live' ? 'email' : 'simulated',
    userId: user.id,
    http: existing ? 200 : 201,
  };
}
