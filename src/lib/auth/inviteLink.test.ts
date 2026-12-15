import { afterEach, describe, expect, it, vi } from 'vitest';

const load = async (url: string) => {
  window.history.replaceState(null, '', url);
  vi.resetModules();
  const mod = await import('./inviteLink');
  mod.captureInviteTokenHash();
  return mod;
};

afterEach(() => { window.history.replaceState(null, '', '/'); });

describe('captureInviteTokenHash', () => {
  it('captures an invite token_hash from the fragment and strips it from the URL', async () => {
    const mod = await load('/admin/invitasjon/#token_hash=abc&type=invite');
    expect(mod.getInviteTokenHash()).toBe('abc');
    expect(window.location.href).not.toContain('abc');
    expect(window.location.pathname).toBe('/admin/invitasjon/');
  });

  it('strips but ignores a token of another type (a recovery token is never accepted here)', async () => {
    const mod = await load('/admin/invitasjon/#token_hash=abc&type=recovery');
    expect(mod.getInviteTokenHash()).toBeNull();
    expect(window.location.href).not.toContain('abc');
  });

  it('does nothing on other routes', async () => {
    const mod = await load('/admin/reset-password/#token_hash=abc&type=invite');
    expect(mod.getInviteTokenHash()).toBeNull();
    expect(window.location.hash).toBe('#token_hash=abc&type=invite');
  });

  it('clears the token once used', async () => {
    const mod = await load('/admin/invitasjon?token_hash=abc&type=invite');
    mod.clearInviteTokenHash();
    expect(mod.getInviteTokenHash()).toBeNull();
  });
});
