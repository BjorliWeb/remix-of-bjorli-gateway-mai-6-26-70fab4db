import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { clearInviteTokenHash, getInviteTokenHash } from '@/lib/auth/inviteLink';

/**
 * Landing page for a food-editor invitation (/admin/invitasjon/).
 *
 * Steps: press «Godta invitasjonen» (spends the one-time token), choose a
 * personal password, then set up two-step sign-in on /admin/mfa, which also
 * runs the normal role gate and sends the editor on to Mat og drikke.
 *
 * This page grants nothing: the role was given by an administrator when the
 * invitation was sent, and Auth enforces its own password policy server-side.
 */

type Status = 'confirm' | 'verifying' | 'checking' | 'password' | 'invalid' | 'expired';

/**
 * How the page was entered, read at module evaluation (before auth-js clears the hash).
 * - Scanner-safe link: #token_hash=…&type=invite (captured in main.tsx) → «Godta invitasjonen».
 * - Auth's own verify link: Auth has already spent the token and redirects here with
 *   #access_token=…&type=invite. The invitee is signed in, so go straight to the password step.
 * - Auth error redirect: #error_code=otp_expired (the link was used, e.g. by a mail scanner, or is too old).
 */
const ENTRY: { callback: boolean; errorCode: string | null } = (() => {
  if (typeof window === 'undefined') return { callback: false, errorCode: null };
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const query = new URLSearchParams(window.location.search);
  const type = query.get('type') ?? hash.get('type');
  return {
    callback: type === 'invite' && (hash.has('access_token') || query.has('code')),
    errorCode: hash.get('error_code') ?? query.get('error_code'),
  };
})();

export const MIN_PASSWORD_LENGTH = 12;

const passwordError = (message: string, code?: string): string => {
  if (code === 'weak_password' || /weak|pwned|compromised/i.test(message)) return 'Passordet er for svakt. Velg et lengre eller mindre vanlig passord.';
  if (/at least|too short|minimum/i.test(message)) return 'Passordet er for kort. Velg et lengre passord.';
  if (code === 'session_not_found' || code === 'session_expired' || /expired|session/i.test(message)) return 'Invitasjonslenken er utløpt. Be administratoren sende en ny invitasjon.';
  return 'Passordet kunne ikke lagres. Prøv igjen.';
};

const AdminAcceptInvite = () => {
  const navigate = useNavigate();
  const [status, setStatus] = useState<Status>(() => (
    getInviteTokenHash() ? 'confirm' : ENTRY.callback ? 'checking' : ENTRY.errorCode === 'otp_expired' ? 'expired' : 'invalid'
  ));
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Auth's own invite link: the session from the redirect unlocks the password step.
  useEffect(() => {
    if (!ENTRY.callback || getInviteTokenHash()) return;
    let active = true;
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (active && session && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) setStatus('password');
    });
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setStatus((prev) => (prev === 'checking' ? (data.session ? 'password' : 'invalid') : prev));
    });
    return () => { active = false; sub.subscription.unsubscribe(); };
  }, []);

  const accept = async () => {
    const tokenHash = getInviteTokenHash();
    if (!tokenHash) { setStatus('invalid'); return; }
    setStatus('verifying');
    clearInviteTokenHash();
    const { data, error: verifyError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'invite' });
    setStatus(!verifyError && data.session ? 'password' : 'invalid');
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (password.length < MIN_PASSWORD_LENGTH) { setError(`Passordet må ha minst ${MIN_PASSWORD_LENGTH} tegn.`); return; }
    if (password !== confirmPassword) { setError('Passordene er ikke like.'); return; }
    setSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (updateError) { setError(passwordError(updateError.message, updateError.code)); return; }
    // Two-step sign-in is required before any editor action.
    navigate('/admin/mfa', { replace: true });
  };

  const card = (children: React.ReactNode) => (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm bg-card border border-border rounded-xl p-8 shadow-sm">
        {children}
        <p className="text-xs text-muted-foreground mt-6"><Link to="/" className="hover:text-foreground">← Tilbake til bjorli.no</Link></p>
      </div>
    </div>
  );

  if (status === 'confirm' || status === 'verifying') {
    return card(<>
      <h1 className="font-display text-2xl font-semibold mb-1 text-foreground">Invitasjon til bjorli.no</h1>
      <p className="text-sm text-muted-foreground mt-4 mb-6">Du er invitert som matredaktør. Du kan oppdatere åpningstider, menyer, bilder og meny-PDF for serveringsstedene. Trykk på knappen for å velge passord og sette opp tofaktor.</p>
      <Button className="w-full" disabled={status === 'verifying'} onClick={accept}>{status === 'verifying' ? 'Kontrollerer lenken …' : 'Godta invitasjonen'}</Button>
    </>);
  }

  if (status === 'checking') {
    return card(<p className="text-sm text-muted-foreground">Kontrollerer invitasjonen …</p>);
  }

  if (status === 'expired') {
    return card(<>
      <h1 className="font-display text-2xl font-semibold mb-1 text-foreground">Invitasjon til bjorli.no</h1>
      <p className="text-sm text-muted-foreground mt-4 mb-6">Invitasjonslenken er allerede brukt eller utløpt. Det skjer også når et e-postprogram åpner lenken automatisk for å sjekke den. Be administratoren trykke «Send ny invitasjon», og åpne bare den nyeste e-posten.</p>
      <Button className="w-full" variant="outline" onClick={() => navigate('/admin/login')}>Til innlogging</Button>
    </>);
  }

  if (status === 'invalid') {
    return card(<>
      <h1 className="font-display text-2xl font-semibold mb-1 text-foreground">Invitasjon til bjorli.no</h1>
      <p className="text-sm text-muted-foreground mt-4 mb-6">Invitasjonslenken er ugyldig, allerede brukt eller utløpt. Lenken varer i 24 timer. Be administratoren sende en ny invitasjon.</p>
      <Button className="w-full" variant="outline" onClick={() => navigate('/admin/login')}>Til innlogging</Button>
    </>);
  }

  return card(<>
    <h1 className="font-display text-2xl font-semibold mb-1 text-foreground">Velg passord</h1>
    <p className="text-sm text-muted-foreground mb-6">Passordet er personlig. Bruk minst {MIN_PASSWORD_LENGTH} tegn. Etterpå setter du opp tofaktor med en autentiseringsapp.</p>
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div><Label htmlFor="invite-password" className="mb-1.5 block text-sm">Passord</Label><Input id="invite-password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
      <div><Label htmlFor="invite-password-confirm" className="mb-1.5 block text-sm">Gjenta passordet</Label><Input id="invite-password-confirm" type="password" autoComplete="new-password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} /></div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={saving} className="w-full">{saving ? 'Lagrer …' : 'Lagre passord og fortsett'}</Button>
    </form>
  </>);
};

export default AdminAcceptInvite;
