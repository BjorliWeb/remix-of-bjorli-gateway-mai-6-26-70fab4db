import { describe, expect, it } from 'vitest';
import { inviteMessage } from './inviteText';

describe('invitation messages', () => {
  it('say clearly when nothing was emailed in a test environment', () => {
    expect(inviteMessage('invited', 'simulated')).toMatchObject({ ok: true, title: 'Invitasjonen er registrert (testmiljø)' });
    expect(inviteMessage('invited', 'simulated').description).toMatch(/ingen e-post er sendt/);
    expect(inviteMessage('invited', 'email').description).toMatch(/24 timer.*tofaktor.*\/admin\/login\//);
  });
  it('never claim success for failed delivery or unknown answers', () => {
    expect(inviteMessage('delivery_failed', 'none')).toMatchObject({ ok: false });
    expect(inviteMessage('delivery_failed', 'none').description).toMatch(/Ingen tilgang er gitt/);
    expect(inviteMessage(undefined, undefined)).toMatchObject({ ok: false });
  });
  it('explain that an existing account gets no invitation link', () => {
    expect(inviteMessage('existing_account_role_granted', 'none').description).toMatch(/Ingen invitasjon er sendt/);
  });
});
