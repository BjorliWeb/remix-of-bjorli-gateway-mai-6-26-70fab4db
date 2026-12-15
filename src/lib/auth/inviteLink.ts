/**
 * Scanner-safe invitation link for new food editors.
 *
 * The invite email links to
 *   https://bjorli.no/admin/invitasjon/#token_hash=…&type=invite
 * instead of Auth's /auth/v1/verify URL. Opening the page does NOT spend the
 * one-time token — only the «Godta invitasjonen» button does (verifyOtp).
 * Same reasoning and same capture-before-render rule as recoveryLink.ts: mail
 * scanners open links but do not press buttons, and the token must never
 * reach analytics, browser history, server logs or Referer headers.
 */

const INVITE_PATH = /^\/admin\/invitasjon\/?$/;

let capturedTokenHash: string | null = null;

/** Read the invite token_hash from the URL, keep it in memory, strip it from the URL. */
export const captureInviteTokenHash = (): void => {
  if (typeof window === 'undefined') return;
  const { pathname, search, hash } = window.location;
  if (!INVITE_PATH.test(pathname)) return;

  const hashParams = new URLSearchParams(hash.replace(/^#/, ''));
  const queryParams = new URLSearchParams(search);
  const source = hashParams.has('token_hash') ? hashParams : queryParams.has('token_hash') ? queryParams : null;
  if (!source) return;

  const tokenHash = source.get('token_hash');
  if (source.get('type') === 'invite' && tokenHash) capturedTokenHash = tokenHash;

  source.delete('token_hash');
  source.delete('type');
  const rest = (p: URLSearchParams, prefix: string) => (p.toString() ? `${prefix}${p}` : '');
  window.history.replaceState(window.history.state, '', `${pathname}${rest(queryParams, '?')}${rest(hashParams, '#')}`);
};

export const getInviteTokenHash = (): string | null => capturedTokenHash;

/** One-time token: forget it once it has been sent to Auth. */
export const clearInviteTokenHash = (): void => {
  capturedTokenHash = null;
};
