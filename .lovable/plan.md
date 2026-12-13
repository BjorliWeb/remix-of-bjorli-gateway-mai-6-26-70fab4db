# Matredaktør for Bjorli.no – isolert forhåndsvisning

## Isolasjon (avgjørende funn)
- Dette prosjektet har én felles backend for forhåndsvisning og produksjon. Arbeid her ville derfor endre produksjonsdatabasen, og lagring fra hovedprosjektet går til GitHub-repoet.
- Løsning: Alt bygges i et eget **utkast** (draft). Utkastet får sin egen testdatabase med samme struktur og ingen data, og sin egen gren. Det slås ikke sammen med main uten din separate godkjenning.
- I utkastet kobles publiseringen aldri til produksjonens deploy-hook. «Publiser» kjører et lokalt bygg og prerendering mot testdatabasen. Ekte Cloudflare-publisering merkes IKKE KJØRT.
- Første steg i utkastet: bekreft at det faktisk har egen database (utkastlisten sier det). Har det det ikke, stopper arbeidet før første databaseendring, og jeg rapporterer.

## Fase 1 – Kartlegging (lesende)
Startpunkter funnet: `src/pages/FoodDrink.tsx` (958 linjer, tekst for seks språk i koden), `src/pages/OpeningHours.tsx`, `src/lib/cms/openingHoursData.ts`, `src/lib/openingHours/season*.ts`, `src/lib/fjellkafe/fjellkafeCopy.ts`, `scripts/prerender.ts` og `scripts/export-cms-content.ts`, rolletabellen `user_roles` (admin, moderator, user), `is_editor` med MFA-krav, `/admin/login`, `/admin/mfa`, `/admin/innsendinger`, `trigger-site-rebuild` og `site_rebuild_state`.
Kartlegg alle serveringssteder (Bjorli Fjellkafe med Kafeen/Loungen, Heiskroa som varmestue, Fjellbua, Loftet om det finnes), menyer, priser, PDF-er og avvik mellom React og prerendering. Motstridende fakta rapporteres, de velges ikke.

## Fase 2 – Rolle og tilgang
- Ny rolleverdi `food_editor` («Matredaktør»), med samme MFA-krav som andre redaktører via `is_editor('food_editor')`.
- Innlogging via dagens `/admin/login` → MFA → `/admin/mat-og-drikke`. Har brukeren også admin/moderator, beholdes dagens landingsside med en lenke til Mat og drikke.
- Egne tabeller og egen lagringsmappe for mat. Policyene gir kun food_editor og admin skrivetilgang. Ingen eksisterende policy utvides. Innsendinger, roller, heistider og andre sider forblir avvist i databasen, ikke bare skjult.
- Rolleadministrasjon: dagens admin-flyt utvides med tildeling og fjerning av Matredaktør. Siste-admin-vernet beholdes.

## Fase 3 – Datamodell
- `food_venues` (stabil id), `food_revisions` (uforanderlig JSON-øyeblikksbilde per revisjon med status kladd, publiserer, publisert eller feilet, forfatter og tidspunkt), `food_drafts` (én per sted, versjonsnummer mot samtidige lagringer) og `food_publish_state` (én aktiv revisjon og atomisk lås, samme mønster som `site_rebuild_state`).
- Ukeplan, datounntak, periodeunntak, kryssing av midnatt, priser i øre (NOK), allergener som faste koder, bilde- og PDF-referanser med unike filnavn, og tekst per språk med status for oversettelse.
- Første revisjon importeres fra dagens innhold i koden, i testdatabasen. Kontrollen sjekker at ingen steder, priser eller tekster går tapt.

## Fase 4 – Felles logikk (Node-sikker, brukt av React og prerendering)
- `src/lib/food/`: validering, `resolveOpenAt(revision, date)` i Europe/Oslo (dato før periode før uke, natt etter midnatt hører til kvelden før), pris- og datoformat per språk.
- Bygget henter den publiserte revisjonen til et uttrekk, akkurat som arrangementene. FoodDrink, Åpningstider og prerendering leser samme uttrekk. Uten uttrekk faller bygget tilbake til gjeldende innhold i koden og stopper, i stedet for å lage tomme sider.

## Fase 5 – Redaktørgrensesnitt
Oversikten «Mat og drikke» og redigering i sju faner, med dagens admin-komponenter: om stedet, åpningstider (inkludert «neste dag»), meny og priser, bilder og PDF, språk, forhåndsvisning med datovelger og seks språk, og historikk med gjenoppretting. Lagre kladd, Forhåndsvis, Publiser (med oppsummering) og Forkast. Varsel ved ulagrede endringer, tilpasset mobil og WCAG 2.1 AA.

## Fase 6 – Publisering og tilbakeføring
Én backend-funksjon `food-publish` sjekker rolle og MFA, validerer, låser og lager én revisjon og én byggejobb (doble trykk og eldre jobber avvises). Status «Publisert» settes først når bygget er bekreftet. Ved feil gjelder forrige revisjon fortsatt, og kladden beholdes. Tilbakeføring lager en ny revisjon fra en gammel og går gjennom samme flyt. I utkastet er byggejobben et lokalt bygg og prerendering.

## Fase 7 – Testing (A–L fra oppdraget)
Testkontoer bare i utkastets database: matredaktør, moderator, admin og anonym, med syntetiske data. Negative tester via REST og lagring for hver avvisning. HTML før JS leses fra `dist/`. Tabellen for seks språk, skjermbilder og statusene BESTÅTT, FEILET eller IKKE KJØRT. Simulert e-post i stedet for ekte invitasjon.

## Fase 8 – Rapport
Lenker til utkastets forhåndsvisning, endringsliste, migrasjoner med tilbakeføring, testtabell, sjekkliste før produksjon og produksjonsstatus.

## Kjente begrensninger
- Ekte Cloudflare-deploy fra utkastet kan ikke testes isolert, fordi `bjorli-staging` er produksjon. Det merkes IKKE KJØRT.
- MFA for testkontoer i utkastet krever TOTP-oppsett. Det gjøres med testhemmeligheter som aldri lagres i kode eller rapport.
- Ingen ny ekstern KI-tjeneste. Eventuelle forslag til oversettelse bruker den eksisterende løsningen og må godkjennes.

## Tekniske detaljer
- Drafts--create med en fullstendig instruks (oppdraget og denne planen). Utkastet bekrefter egen database før `lov_database--migration`.
- `ALTER TYPE app_role ADD VALUE 'food_editor'` i en egen migrasjon (enum-verdien må committes før bruk).
- Lagringsbøtte `food-media` (privat for kladder, offentlige publiserte kopier med hash i navnet), opprettet med lagringsverktøyet. Policyene ligger i migrasjonen.
