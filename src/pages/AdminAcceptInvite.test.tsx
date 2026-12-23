import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ComponentType } from 'react';

const { authMock, navigateMock } = vi.hoisted(() => ({
  authMock: { verifyOtp: vi.fn(), updateUser: vi.fn(), getSession: vi.fn(), onAuthStateChange: vi.fn() },
  navigateMock: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: authMock } }));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => navigateMock };
});

const loadPage = async (url: string): Promise<ComponentType> => {
  window.history.replaceState(null, '', url);
  vi.resetModules();
  (await import('@/lib/auth/inviteLink')).captureInviteTokenHash();
  return (await import('./AdminAcceptInvite')).default;
};
const renderPage = (Page: ComponentType) => render(<MemoryRouter><Page /></MemoryRouter>);

beforeEach(() => {
  vi.clearAllMocks();
  authMock.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
  authMock.getSession.mockResolvedValue({ data: { session: null } });
});

describe('AdminAcceptInvite', () => {
  it('does not spend the token on page load; only the button does', async () => {
    const Page = await loadPage('/admin/invitasjon/#token_hash=tok&type=invite');
    renderPage(Page);
    expect(authMock.verifyOtp).not.toHaveBeenCalled();
    expect(window.location.href).not.toContain('tok');
    authMock.verifyOtp.mockResolvedValue({ data: { session: { user: { id: 'u' } } }, error: null });
    fireEvent.click(screen.getByRole('button', { name: 'Godta invitasjonen' }));
    await screen.findByRole('heading', { name: 'Velg passord' });
    expect(authMock.verifyOtp).toHaveBeenCalledWith({ token_hash: 'tok', type: 'invite' });
  });

  it('shows a clear message for an expired or used link', async () => {
    const Page = await loadPage('/admin/invitasjon/#token_hash=tok&type=invite');
    renderPage(Page);
    authMock.verifyOtp.mockResolvedValue({ data: { session: null }, error: { message: 'Token has expired' } });
    fireEvent.click(screen.getByRole('button', { name: 'Godta invitasjonen' }));
    expect(await screen.findByText(/ugyldig, allerede brukt eller utløpt/)).toBeTruthy();
  });

  it('without a token it never calls Auth', async () => {
    const Page = await loadPage('/admin/invitasjon/');
    renderPage(Page);
    expect(screen.getByText(/ugyldig, allerede brukt eller utløpt/)).toBeTruthy();
    expect(authMock.verifyOtp).not.toHaveBeenCalled();
  });

  it('requires 12 characters and matching passwords, then sends the editor to two-step setup', async () => {
    const Page = await loadPage('/admin/invitasjon/#token_hash=tok&type=invite');
    renderPage(Page);
    authMock.verifyOtp.mockResolvedValue({ data: { session: { user: { id: 'u' } } }, error: null });
    fireEvent.click(screen.getByRole('button', { name: 'Godta invitasjonen' }));
    await screen.findByRole('heading', { name: 'Velg passord' });
    const [pw, again] = [screen.getByLabelText('Passord'), screen.getByLabelText('Gjenta passordet')];
    const save = screen.getByRole('button', { name: 'Lagre passord og fortsett' });
    fireEvent.change(pw, { target: { value: 'kort' } }); fireEvent.change(again, { target: { value: 'kort' } });
    fireEvent.click(save);
    expect(await screen.findByText('Passordet må ha minst 12 tegn.')).toBeTruthy();
    fireEvent.change(pw, { target: { value: 'fjellkafe-onsdag' } }); fireEvent.change(again, { target: { value: 'fjellkafe-torsdag' } });
    fireEvent.click(save);
    expect(await screen.findByText('Passordene er ikke like.')).toBeTruthy();
    expect(authMock.updateUser).not.toHaveBeenCalled();
    authMock.updateUser.mockResolvedValue({ error: null });
    fireEvent.change(again, { target: { value: 'fjellkafe-onsdag' } });
    fireEvent.click(save);
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/admin/mfa', { replace: true }));
    expect(authMock.updateUser).toHaveBeenCalledWith({ password: 'fjellkafe-onsdag' });
  });

  it('accepts Auth\'s own invite link: the redirect session goes straight to the password step', async () => {
    authMock.getSession.mockResolvedValue({ data: { session: { user: { id: 'u' } } } });
    const Page = await loadPage('/admin/invitasjon/#access_token=a&refresh_token=b&expires_in=3600&token_type=bearer&type=invite');
    renderPage(Page);
    await screen.findByRole('heading', { name: 'Velg passord' });
    expect(authMock.verifyOtp).not.toHaveBeenCalled();
  });

  it('explains an expired or scanner-used link from Auth\'s error redirect', async () => {
    const Page = await loadPage('/admin/invitasjon/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
    renderPage(Page);
    expect(screen.getByText(/automatisk for å sjekke den/)).toBeTruthy();
  });

  it('never unlocks the password step for a signed-in visitor without an invite callback', async () => {
    authMock.getSession.mockResolvedValue({ data: { session: { user: { id: 'admin' } } } });
    const Page = await loadPage('/admin/invitasjon/');
    renderPage(Page);
    expect(screen.getByText(/ugyldig, allerede brukt eller utløpt/)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Velg passord' })).toBeNull();
  });
});

