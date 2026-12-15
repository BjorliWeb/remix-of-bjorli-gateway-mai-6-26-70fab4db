# Matredaktør – feilretting B/C/D (Claude Code, 15.12.2026)

Grein: `fix/matredaktor-claude` (lokal, ikke pushet). Utgangspunkt: `origin/main` @ `b149314`.
Ingen produksjonsendring, ingen e-post, ingen byggekrok, ingen Lovable-kreditter er brukt.
Migrasjon 0014 er ikke kjørt på nytt i produksjon.

Alt under «BESTÅTT» er kjørt lokalt mot en engangsdatabase eller med simulerte
tjenester. Ingenting her er verifisert produksjonsfunksjonalitet.

---

## 1. Bekreftelse på produksjonsrettingen A

**IKKE VERIFISERT herfra.** Denne økten har ingen tilgang til produksjonen (bevisst).
Rettingen er gjenskapt og bekreftet isolert. Ren installasjonstest 01–02:
- Før 0014 oppstår `unknown_food_venue`.
- Etter 0014 er rekkefølgen `fjellkafe:1, loftet:2, heiskroa:3, fjellbua:4`, og den samsvarer med den aktive revisjonen.
- Det finnes ingen triggere, migrasjonen er idempotent, og publiseringsstatus, revisjoner og `site_rebuild_state` er uendret.

Lesende kontroll eieren kan kjøre i produksjonens SQL-redigering (endrer ingenting):

```sql
SELECT slug, display_order FROM public.food_venues ORDER BY display_order;
SELECT v->>'slug' FROM public.food_revisions r, jsonb_array_elements(r.content->'venues') v
 WHERE r.id = (SELECT active_revision_id FROM public.food_publish_state);
SELECT status, pending_revision_id FROM public.food_publish_state;
```

## 2. Kontroll av overgangen fra utkast til produksjon (lesende, mot repoet)

Sammenligningen er gjort mot repoet og en database bygget kun fra de sporede
migrasjonene. Produksjonen er ikke lest. Avvik er klassifisert etter konsekvens.

| # | Avvik | Konsekvens | Status |
|---|---|---|---|
| A1 | `has_current_editor_mfa()`, `editor_privilege_state`, `editor_mfa_verifications` og triggeren på `user_roles` finnes i produksjonen, men **ingen sporet migrasjon oppretter dem**. En ren installasjon stopper i migrasjon 0003. | **Høy** for gjenoppretting og nye miljøer. **Ingen** for dagens produksjon. | Forslag: `docs/matredaktor/pending/editor_mfa_baseline_forslag.sql` (IF NOT EXISTS). Krever egen godkjenning. |
| A2 | Ingen migrasjon oppretter lagringsområdet `food-drafts`. Bildeopplasting feiler i et nytt miljø. | Middels for nye miljøer. Ukjent for produksjonen, kontrolleres lesende. | Forslag: `pending/food_drafts_bucket_up.sql`. Krever godkjenning. |
| A3 | Lagringsområdet `food-public` finnes ikke. Bare leseregelen finnes (sikkerhetsfunnet). | Lav. | Se punkt 7. |
| A4 | `db/seed.sql` inneholder testbrukere, roller, `food_venues` (nå dekket av 0014), førstegangsimport og test-innsendinger. Førstegangsimporten ligger også i migrasjonene. Andre nødvendige grunndata finnes bare i seed: ingen funnet. | Ingen etter 0014. | – |
| A5 | `/admin/mat-og-drikke/` hadde ikke app-skall og ble levert med HTTP 404 (siden virket likevel). | Lav. | Rettet: lagt til i `APP_SHELL_ROUTES`. |
| A6 | Invitasjons-e-posten var engelsk, og lenken gikk rett til Auths verify-URL, som e-postskannere kan bruke opp. | Middels. | Rettet: norsk mal og skannertrygg lenke. |
| A7 | Edge-funksjonene bruker hemmeligheter. Bare navnene er kontrollert, ikke verdiene: `CLOUDFLARE_DEPLOY_HOOK_URL`, `FOOD_PUBLIC_SITE_URL`, `FOOD_BUILD_TOKEN`, `LOVABLE_API_KEY`, `SUPABASE_URL`/`SERVICE_ROLE_KEY`/`ANON_KEY`. Byggescriptene bruker `FOOD_BUILD_SOURCE_URL`, `FOOD_BUILD_TOKEN` og `FOOD_BUILD_FROM_DATABASE`. | Middels: om de finnes i produksjonen er ikke verifisert. | Lesende kontroll i Lovable Cloud → Secrets (bare navn). |
| A8 | **Ny sperre:** e-post og Cloudflare-bygg utløses nå bare når `SUPABASE_URL` er nøyaktig `https://bbcondnkfxkylfmlektf.supabase.co`. Har produksjonen en annen form, for eksempel egendefinert domene, blir bygg og invitasjoner *simulert*. Det er synlig i grensesnittet, og ingenting sendes. | Middels: sperren feiler trygt, men publisering vil stå i kø. | Verifiseres lesende etter utrulling (punkt 9). |
| A9 | `auth-email-hook` er ikke sperret for ikke-produksjon (gjelder også e-post for passordtilbakestilling). | Lav, utenfor omfang. | Rapportert, ikke endret. |
| A10 | Eksisterende atferd: står publiseringen som `not_configured` eller `simulated`, venter kandidaten i `publishing` til gjenopprettingen etter 30 minutter. | Lav. | Uendret. |
| A11 | Nettstedets globale Ahrefs-analyse (`index.html`) lastes også på `/admin/*`. | Lav, personvern og støy. | Rapportert, ikke endret. |

Oversettelser, revisjoner, publisering, tilbakeføring, bilder og PDF er testet isolert (punkt 5).

## 3. Forhåndsvisningslenke

**Ingen.** Lovable er bevisst ikke brukt (ingen Accept, ingen kreditter). Lokal kjøring:

```bash
python3 -I -B scripts/matredaktor/local_rest_bridge.py --port 54399
```

Start deretter Vite med bare lokale verdier: `env -i PATH=$PATH HOME=… VITE_SUPABASE_URL=http://127.0.0.1:54399 VITE_SUPABASE_PUBLISHABLE_KEY=<anonKey fra broen> SUPABASE_URL=… node_modules/.bin/vite --host 127.0.0.1 --port 8090`. Åpne `/admin/mat-og-drikke/` med en testøkt (se `browser_food_editor.cjs`).

## 4. Endringsliste

- **Sperre mot ekte e-post og Cloudflare:**
  - `_shared/deliveryEnvironment.ts` tillater levering bare når backend er identifisert som produksjon.
  - `trigger-site-rebuild` gir `simulated` uten å kontakte byggekroken.
  - Invitasjoner bruker `generateLink`, som ikke sender noe.
- **Feilmeldinger (`editorErrors.ts`):** konkrete norske meldinger for:
  - utløpt innlogging eller tofaktor (med lenke til ny innlogging i ny fane), manglende tilgang og konflikt med annen økt,
  - ugyldig innhold, nettverksfeil og opptatt publisering.
  Meldingen blir stående til den lukkes. Ulagrede endringer lagres i nettleseren og kan hentes tilbake etter feil eller ny innlasting. En gammel kopi gir konflikt i stedet for å overskrive.
- **Hurtigknapper (`revealTarget.ts`):** flytter rulling og tastaturfokus til riktig felt, også når samme sted og fane er valgt. Tar hensyn til den flytende menylinjen og handlingslinjen nederst, og hopper i stedet for å rulle ved redusert bevegelse.
- **Åpningstider:**
  - Hver ukedag har tre tydelige valg: Ikke registrert, Åpen og Stengt hele dagen.
  - Hjelpetekst forklarer faste tider, datounntak, stengt, mangler og stengetid etter midnatt.
  - Hvis en lagret åpningstid fjernes, må det bekreftes før lagring.
  - Ukeplanen forsvinner ikke lenger når siste dag tømmes.
- **«Test åpningstidene dine» (`openingCheck.ts`):** viser Åpent, Stengt eller Åpningstider mangler, inkludert stengetid etter midnatt fra dagen før. Testen lagrer og publiserer ingenting. Manglende tider vises aldri som stengt.
- **Testtekster fjernet:** «isolert forhåndsvisning», «Simulert invitasjon», «Publisert i forhåndsvisningen» og lignende er borte. Testmiljøet merkes bare der det faktisk er test (dev eller Lovable-forhåndsvisning).
- **Ekte invitasjonsflyt:**
  - Administratoren kan sende invitasjon, se status (aktiv / bekreftet, men aldri innlogget / invitert / utløpt) og tofaktorstatus, sende på nytt og fjerne tilgang med bekreftelse.
  - Ny side `/admin/invitasjon/` bruker lenken først når personen trykker på knappen. Deretter velger personen passord (minst 12 tegn) og setter opp tofaktor.
  - Norsk e-post med skannertrygg lenke.
  - Reglene: en eksisterende konto får bare rollen, uten e-post; en ny invitasjon sendes ikke mens den gamle fortsatt gjelder; levering som feiler gir ingen rolle.
- **App-skall** for `/admin/mat-og-drikke/` og `/admin/invitasjon/`.
- **Forslag (ikke kjørt noe sted utenfor test):** `docs/matredaktor/pending/*.sql`.
- **Testverktøy:** `scripts/matredaktor/` med engangsdatabase, ren-installasjonstest, lokal API-bro og nettlesertest.

## 5. Testresultater

| Område | Resultat | Bevis |
|---|---|---|
| Ren installasjon kun fra migrasjoner (uten seed.sql) | BESTÅTT* | `test_food_clean_install.py` 12/12. *Krever MFA-grunnlaget A1 før 0003. |
| Feilen før/etter 0014 | BESTÅTT | test 01–02 |
| Admin: første lagring onsdag 10–17, utlogging/innlogging, åpne igjen | BESTÅTT | DB-test 03 + nettleser |
| Matredaktør: det samme, pluss redigering og ny lagring | BESTÅTT | DB-test 04 + nettleser |
| Publisert versjon og byggekø uendret ved lagring | BESTÅTT | fingeravtrykk før og etter, DB og nettleser |
| Alle fire serveringssteder | BESTÅTT | DB-test 05 + nettleser (mobil) |
| Flere samtidige økter | BESTÅTT | DB-test 06 (parallelle tråder) + nettleser (konfliktmelding, ingen overskriving) |
| Alle seks språk | BESTÅTT | forhåndsvisning i nettleser på no/en/de/nl/da/sv; ved publisering skrives alle språk om |
| Publisering og tilbakeføring (DB, bilder og PDF) | BESTÅTT | DB-test 10–11 (`complete_food_publish` kalt som verifikatoren) |
| Publisering og tilbakeføring med fullt bygg utløst fra nettleseren | IKKE KJØRT | ville skrive til arbeidstreet og trengt edge-funksjoner |
| Ekte Cloudflare-bygg og deploy-verifisering | IKKE KJØRT | forbudt i denne runden |
| Mobil og desktop | BESTÅTT | Playwright iPhone 13 og 1366×900 med skjermbilder |
| Hurtigknapper, rulling og fokus | BESTÅTT | nettleser og enhetstester. Fant og rettet feil med den flytende menyen. |
| Feilmeldinger (nettverk, utløpt innlogging, konflikt) og gjenoppretting | BESTÅTT | nettleser og enhetstester |
| «Test åpningstidene dine» | BESTÅTT | nettleser (ingen lagring) og 11 enhetstester |
| Bekreftelse når åpningstid fjernes | BESTÅTT | nettleser |
| Eksisterende arrangementsredaktør | BESTÅTT | DB-test 08 + nettleser (`/admin/innsendinger/`) |
| Avvisning av uautorisert tilgang (uinnlogget, uten MFA, MFA eldre enn 30 dager, moderator, vanlig bruker, anon) | BESTÅTT | DB-test 07 + nettleser |
| Sperre for e-post (4 miljøer) | BESTÅTT | `foodGates.test.ts`, med negativ kontroll |
| Sperre for bygg (4 miljøer) | BESTÅTT | `foodGates.test.ts` og `rebuild.test.ts`, med negativ kontroll |
| Invitasjonsregler (funksjon) | BESTÅTT | `foodInvite.test.ts` 8/8 |
| Invitasjonsgrensesnitt (send, dobbel, på nytt, fjern) | BESTÅTT (simulert) | nettleser mot broens kopi av reglene |
| Invitasjonsside (`/admin/invitasjon/`) | BESTÅTT (simulert Auth) | 4 komponenttester og 4 lenketester |
| Ekte e-post, GoTrue-innlogging og TOTP | IKKE KJØRT | ingen GoTrue lokalt; forbudt mot produksjon |
| `food-public`-regel fjernet isolert (bilder, PDF, tilbakeføring, ned/opp) | BESTÅTT | DB-test 12 |
| Lovables sikkerhetsskanning etter fjerning | IKKE KJØRT | skanneren er bare i Lovable. Tilsvarende spørring testet. |
| Hele vitest-suiten | BESTÅTT | 607 bestått, 3 hoppet over (forhåndseksisterende) |
| Edge-funksjoner (vitest) | BESTÅTT | 38/38 |
| TypeScript | BESTÅTT | `tsc --noEmit` |
| Lint | BESTÅTT for endrede filer | 19 feil i repoet fantes på `main` fra før, ingen nye |
| Produksjonsbygg lokalt (`bun run build`) | BESTÅTT* | *med `ALLOW_MISSING_EVENTS=1` fordi edge-funksjonene ikke kjører lokalt. Begge nye app-skall er generert. Sitemap tilbakestilt etterpå. |
| Ingen nettverkskall utenfor 127.0.0.1 | BESTÅTT | Playwright blokkerte og loggførte alt annet. Eneste forsøk var Ahrefs-analysen (A11). |

Isolasjon:
- Det finnes ingen `.env` i klonen, og ingen SUPABASE-, CF- eller VITE-variabler i terminalen.
- Vite er startet med `env -i` og bare lokale verdier.
- Databasen bruker en Unix-socket uten nettverk. Broen lytter bare på 127.0.0.1 og godtar bare egne testtokener.

## 6. Status for Simonas konto (simona@bjorli.no)

**IKKE KJØRT.** Det finnes ingen produksjonstilgang i denne økten, og kontoen er ikke rørt. Lesende sjekk eieren kan kjøre:

```sql
SELECT u.id, u.email_confirmed_at, u.invited_at, u.confirmation_sent_at, u.last_sign_in_at,
       array(SELECT role FROM public.user_roles r WHERE r.user_id = u.id) AS roles,
       (SELECT count(*) FROM auth.mfa_factors f WHERE f.user_id = u.id AND f.status = 'verified') AS mfa
FROM auth.users u WHERE lower(u.email) = 'simona@bjorli.no';
```

Slik tolkes svaret:
- `email_confirmed_at` er bare registrert bekreftelse i databasen. Det dokumenterer ikke at Simona har mottatt eller bekreftet noe selv.
- Bevis på faktisk utsendt invitasjon finnes bare i e-postloggen (Lovable eller e-postleverandøren). `invited_at` er ikke bevis.
- `last_sign_in_at` er tom hvis hun aldri har logget inn.

Slik kommer Simona i gang:
- **Kontoen er bekreftet:** hun bruker «Glemt passord» på `/admin/login/`, velger passord og setter opp tofaktor. Etterpå sendes hun direkte til Mat og drikke.
- **Kontoen er ikke bekreftet:** administratoren bruker «Send ny invitasjon» i den nye tilgangsseksjonen. Det krever eierens godkjenning, og ingen invitasjon er sendt nå.

## 7. Status for sikkerhetsfunnet food-public

- Det finnes ingen avhengigheter: publiserte filer bygges inn i nettstedet (`/generated/food/…`), ikke i lagringsområdet `food-public`.
- Lagringsområdet finnes ikke.
- Fjerning er testet isolert: publisering av bilde og PDF, tilbakeføring og gjenopprettingsskript ned og opp.
- `docs/matredaktor/pending/food_public_policy_remove_up.sql` og `_down.sql` ligger klare.
- **Regelen er ikke fjernet i produksjon.** Det venter på separat godkjenning.

## 8. Gjenstående begrensninger og risiko

1. Ekte innlogging med passord og TOTP, ekte e-post og ekte Cloudflare-bygg er ikke kjørt.
2. Sperren (A8) må bekreftes etter utrulling: `site_rebuild_state.last_status` må ikke bli `simulated_non_production`, og tilgangsseksjonen må ikke vise «Testmiljø».
3. A1 og A2 (MFA-grunnlag og `food-drafts`) bør inn i sporede migrasjoner etter egen godkjenning.
4. Gjenværende kladder og kø (A10) er uendret.
5. Lokal sikkerhetskopi av ulagrede endringer ligger i nettleserens localStorage på maskinen. Den er ikke synlig for andre brukere, men blir værende til den hentes tilbake eller forkastes.

## 9. Produksjonsplan med tilbakeføring (krever eierens godkjenning per trinn)

1. **Gjennomgang:** eieren ser over grenen `fix/matredaktor-claude`. Pushing gjøres av eieren eller etter uttrykkelig tillatelse.
2. **Lesende forhåndssjekk:** SQL-en i punkt 1 og 6, pluss:
   ```sql
   SELECT id FROM storage.buckets;
   SELECT policyname FROM pg_policies WHERE tablename = 'objects';
   SELECT * FROM public.site_rebuild_state;
   ```
3. **Utrulling:**
   - Merge til `main`. Cloudflare bygger `bjorli-staging`, som betjener bjorli.no.
   - Edge-funksjonene `food-editor-access`, `trigger-site-rebuild`, `auth-email-hook` og `_shared` deployes via Lovable Cloud.
   - Ingen databasemigrasjon i denne leveransen.
4. **Etterkontroll, lesende:**
   - Admin åpner `/admin/mat-og-drikke/`. Siden skal ikke vise «Testmiljø», og tilgangslisten skal vise `delivery: live`.
   - `/admin/mat-og-drikke/` og `/admin/invitasjon/` skal gi HTTP 200.
   - Første ekte publisering gjøres med eieren til stede, med kontroll av `site_rebuild_state`.
5. **Tilbakeføring:**
   - `git revert` av merge-commiten på `main` gir et nytt Cloudflare-bygg med forrige versjon.
   - Edge-funksjonene redeployes fra forrige `main`.
   - Ingen databaseendring trenger å rulles tilbake. Kladder som er lagret i mellomtiden er kompatible.
   - Står en publisering fast i `publishing`, rydder `recover_expired_food_publish` den etter 30 minutter.
6. **Egne godkjenninger senere:** A1 og A2 som migrasjoner, og fjerning av `food-public`-regelen.

## 10. Anbefaling

**CONDITIONAL GO** for utrulling av kodeendringene. Vilkår:
- Eieren har gjennomgått grenen.
- Den lesende forhåndssjekken (trinn 2) bekrefter 0014 og at det finnes MFA-objekter i produksjonen.
- Etterkontrollen (trinn 4) bekrefter at leveringssperren står på `live` i produksjonen før første invitasjon eller publisering.

Ekte e-post og bygg skal først prøves med eieren til stede.

---

## Tillegg: lesende produksjonskontroll 15.12.2026 (utført av eier)

Eieren kjørte den lesende kontrollspørringen i Lovable Cloud. Ingenting ble endret.

| Rad | Resultat | Vurdering |
|---|---|---|
| 1–2 | fjellkafe, loftet, heiskroa, fjellbua i riktig rekkefølge, i tabellen og i aktiv revisjon | Retting A (0014) er bekreftet i produksjon. |
| 3–4 | `published`, ingen ventende revisjon, 0 kladder | Klar for utrulling. |
| 5–6 | MFA-funksjonen og begge tabellene finnes | A1 gjelder bare nye miljøer. Ikke til hinder for utrulling. |
| 7–8 | `food-drafts` finnes, `food-public`-regelen finnes | A2 er ikke et problem i produksjon. Regelen venter på egen godkjenning. |
| 9 | Ingen i kø. Siste status `triggered` 13.12 kl. 14.36 | Bygget ble startet. Om det besto er ikke kjent: sjekk lesende i Cloudflare Pages. |
| 10 | Simona: rolle `food_editor`, invitert og bekreftelse sendt 14.12 kl. 23.01, ikke e-postbekreftet, aldri innlogget, 0 tofaktormetoder | Invitasjonen er registrert sendt, men mottak er ikke dokumentert. Lenken har ikke blitt brukt, og med 24 timers levetid er den trolig utløpt. |

De sju nøkkelnavnene finnes (fire i Lovable Secrets, tre i Cloudflare Pages `bjorli-staging` → Production). Verdiene er ikke åpnet.

**Simona:** trenger en ny invitasjon. Den bør sendes *etter* utrulling med «Send ny invitasjon». Da får hun norsk e-post med skannertrygg lenke. Å sende krever eierens beslutning.

**Oppdatert anbefaling: GO for utrulling av koden**, når eieren har gått gjennom grenen. Etterkontrollen i punkt 9, trinn 4 gjelder fortsatt.

Ennå ikke verifisert:
- `SUPABASE_URL` i edge-funksjonene (A8).
- Ekte e-post.
- Et ekte publiseringsbygg.
