/** Admin-facing texts for food editor invitations. Plain Norwegian, no internal codes. */
export type InviteOutcome =
  | 'invited' | 'invitation_resent' | 'already_invited' | 'already_editor'
  | 'existing_account_role_granted' | 'delivery_failed' | 'role_assignment_failed';
export type EditorStatus = 'active' | 'confirmed_never_signed_in' | 'invited' | 'invitation_expired';

export const EDITOR_STATUS: Record<EditorStatus, string> = {
  active: 'Aktiv',
  confirmed_never_signed_in: 'Konto klar – har ikke logget inn ennå',
  invited: 'Invitert – venter på svar',
  invitation_expired: 'Invitasjonen er utløpt',
};

export function inviteMessage(outcome: string | undefined, delivery: string | undefined): { title: string; description: string; ok: boolean } {
  const simulated = delivery === 'simulated';
  const sent = simulated
    ? 'Dette er et testmiljø: ingen e-post er sendt, og lenken er ikke delt.'
    : 'Personen får en personlig e-post med en lenke som varer i 24 timer, velger eget passord, setter opp tofaktor og logger inn på /admin/login/.';
  switch (outcome as InviteOutcome) {
    case 'invited': return { ok: true, title: simulated ? 'Invitasjonen er registrert (testmiljø)' : 'Invitasjonen er sendt', description: sent };
    case 'invitation_resent': return { ok: true, title: simulated ? 'Ny invitasjon er registrert (testmiljø)' : 'Ny invitasjon er sendt', description: `Den forrige lenken virker ikke lenger. ${sent}` };
    case 'already_invited': return { ok: true, title: 'Personen er allerede invitert', description: 'Invitasjonen er fortsatt gyldig, så ingen ny e-post er sendt. Bruk «Send ny invitasjon» hvis e-posten ikke har kommet fram.' };
    case 'already_editor': return { ok: true, title: 'Personen er allerede matredaktør', description: 'Ingenting er endret.' };
    case 'existing_account_role_granted': return { ok: true, title: 'Tilgang lagt til eksisterende konto', description: 'Kontoen fantes fra før. Ingen invitasjon er sendt. Personen logger inn med sitt eget passord og tofaktor på /admin/login/.' };
    case 'delivery_failed': return { ok: false, title: 'Invitasjonen ble ikke sendt', description: 'E-posten kunne ikke leveres. Ingen tilgang er gitt. Kontroller adressen og prøv igjen.' };
    case 'role_assignment_failed': return { ok: false, title: 'Tilgangen ble ikke lagt til', description: 'Kontoen finnes, men rollen som matredaktør ble ikke lagret. Prøv igjen.' };
    default: return { ok: false, title: 'Invitasjonen ble ikke registrert', description: 'Noe gikk galt hos oss. Ingen tilgang er gitt. Prøv igjen om litt.' };
  }
}
