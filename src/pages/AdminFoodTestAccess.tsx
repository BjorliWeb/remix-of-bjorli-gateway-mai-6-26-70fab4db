import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';

/** Draft-only, single-use owner setup. No password or authenticator secret is persisted by the UI. */
export default function AdminFoodTestAccess() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const token = params.get('nokkel') ?? '';

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (password.length < 12) { setError('Bruk minst 12 tegn i passordet.'); return; }
    if (password !== confirmation) { setError('Passordene er ikke like.'); return; }
    setBusy(true);
    const { data, error: invokeError } = await supabase.functions.invoke('food-test-access', {
      body: { token, password },
    });
    setBusy(false);
    setPassword(''); setConfirmation('');
    if (invokeError || data?.status !== 'password_set') {
      setError('Lenken er utløpt eller allerede brukt. Be om en ny engangslenke.');
      return;
    }
    navigate('/admin/login?mat=oppsett-fullfort', { replace: true });
  };

  return (
    <main className="min-h-[70vh] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 md:p-8 shadow-sm">
        <KeyRound className="mb-4 text-secondary" aria-hidden />
        <h1 className="font-display text-2xl font-semibold">Sett opp testkonto for Matredaktør</h1>
        <p className="mt-2 text-sm text-muted-foreground">Dette gjelder bare den isolerte testkontoen food-editor@example.com. Velg ditt eget passord. Etterpå logger du inn og registrerer din egen autentikator med QR-kode.</p>
        {!token ? <p role="alert" className="mt-6 text-destructive">Engangsnøkkelen mangler. Åpne den fullstendige lenken du fikk.</p> : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div><Label htmlFor="test-password">Nytt passord</Label><Input id="test-password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} /></div>
            <div><Label htmlFor="test-password-confirm">Gjenta nytt passord</Label><Input id="test-password-confirm" type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : null} Lagre passord og gå til innlogging</Button>
          </form>
        )}
        <p className="mt-6 text-xs text-muted-foreground">Passordet sendes kun til utkastets egen innloggingstjeneste. Det lagres ikke i nettleserens lagring, kode eller rapport.</p>
        <Link to="/admin/login" className="mt-4 inline-block text-sm text-secondary underline underline-offset-2">Til innlogging</Link>
      </div>
    </main>
  );
}
