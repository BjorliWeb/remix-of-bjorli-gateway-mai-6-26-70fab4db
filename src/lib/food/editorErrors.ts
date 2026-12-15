/**
 * Plain-Norwegian error messages for the food editor.
 *
 * Every message says what happened, whether the work is kept, and what to do
 * next. Database error names, SQL, internal messages and personal data are
 * never shown: only the classified kind decides the text.
 */
export type FoodErrorKind =
  | 'session'          // login expired or MFA missing/expired
  | 'forbidden'        // signed in with MFA, but no food editor rights
  | 'conflict'         // someone else saved first
  | 'invalid'          // the content was rejected
  | 'unknown_venue'    // venue row missing in the database
  | 'invalid_revision' // the base/rollback revision is not a published one
  | 'missing_source'   // no published content to start from
  | 'busy'             // another food publication is running
  | 'network'          // no answer from the server
  | 'technical';       // anything else

export type FoodAction = 'save' | 'publish' | 'discard' | 'rollback';

interface ErrorLike { message?: string | null; code?: string | null; status?: number | null; name?: string | null }

/** Access errors need one more client-side check (MFA) before they can be told apart. */
export function classifyFoodError(error: unknown): FoodErrorKind | 'access' {
  const e = (error ?? {}) as ErrorLike;
  const message = String(e.message ?? '');
  const code = String(e.code ?? '');
  if (code === 'PGRST301' || code === 'PGRST303' || e.status === 401 || /jwt (expired|invalid)|invalid jwt/i.test(message)) return 'session';
  if (message === 'food_access_denied' || code === '42501') return 'access';
  if (message === 'edit_conflict' || code === 'P0002') return 'conflict';
  if (message === 'publish_in_progress') return 'busy';
  if (message === 'unknown_food_venue') return 'unknown_venue';
  if (message === 'invalid_base_revision' || message === 'invalid_rollback_source') return 'invalid_revision';
  if (message === 'missing_food_source' || message === 'missing_active_food_revision') return 'missing_source';
  if (message === 'invalid_food_draft' || message === 'unknown_food_media' || code === '22P02' || code === '23514') return 'invalid';
  if (e.name === 'TypeError' || /failed to fetch|networkerror|load failed|fetch failed/i.test(message)) return 'network';
  return 'technical';
}

const KEPT: Record<FoodAction, string> = {
  save: 'Endringene dine står fortsatt i skjemaet, og en kopi er lagret i denne nettleseren.',
  publish: 'Den publiserte versjonen på bjorli.no er uendret, og kladden er bevart.',
  discard: 'Kladden er ikke forkastet.',
  rollback: 'Den publiserte versjonen på bjorli.no er uendret.',
};

const FAILED: Record<FoodAction, string> = {
  save: 'Kladden ble ikke lagret',
  publish: 'Publiseringen ble ikke startet',
  discard: 'Kladden ble ikke forkastet',
  rollback: 'Tilbakeføringen ble ikke startet',
};

export function foodErrorMessage(kind: FoodErrorKind, action: FoodAction): { title: string; description: string } {
  const kept = KEPT[action];
  switch (kind) {
    case 'session':
      return { title: 'Innloggingen har gått ut', description: `${kept} Logg inn på nytt med passord og kode fra autentiseringsappen, og prøv igjen. Du kan logge inn i en ny fane uten å lukke denne.` };
    case 'forbidden':
      return { title: 'Du har ikke tilgang til Mat og drikke', description: `${kept} Kontoen din mangler rettigheter som matredaktør. Kontakt en administrator.` };
    case 'conflict':
      return { title: 'Noen andre har lagret først', description: `${action === 'save' ? 'Endringene dine står fortsatt i skjemaet, og en kopi er lagret i denne nettleseren.' : kept} Ingenting er overskrevet. Last inn siden på nytt for å se den nyeste kladden, og legg deretter inn endringene dine igjen.` };
    case 'invalid':
      return { title: `${FAILED[action]}: innholdet ble avvist`, description: `${kept} Kontroller åpningstider, priser og filer, og prøv igjen.` };
    case 'unknown_venue':
      return { title: `${FAILED[action]}: serveringsstedet mangler`, description: `${kept} Serveringsstedet er ikke registrert i databasen. Dette er ikke din feil. Kontakt den som drifter nettstedet.` };
    case 'invalid_revision':
      return { title: `${FAILED[action]}: versjonen er utdatert`, description: `${kept} Det publiserte innholdet er endret siden du åpnet siden. Last inn siden på nytt og prøv igjen.` };
    case 'missing_source':
      return { title: `${FAILED[action]}: publisert innhold mangler`, description: `${kept} Det finnes ikke noe publisert innhold å ta utgangspunkt i. Dette er ikke din feil. Kontakt den som drifter nettstedet.` };
    case 'busy':
      return { title: 'En annen publisering pågår', description: `${kept} Vent til den er ferdig, og prøv igjen om noen minutter.` };
    case 'network':
      return { title: `${FAILED[action]}: ingen kontakt med serveren`, description: `${kept} Sjekk nettforbindelsen og prøv igjen.` };
    default:
      return { title: `${FAILED[action]}: teknisk feil`, description: `${kept} Feilen ligger hos oss, ikke hos deg. Prøv igjen om litt. Hvis det fortsatt ikke virker, kontakt den som drifter nettstedet.` };
  }
}
