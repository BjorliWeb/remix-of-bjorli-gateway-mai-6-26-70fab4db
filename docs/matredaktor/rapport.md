# Matredaktør – leveranserapport (isolert utkast)

Dato: 14.12.2026. Utkast: «Matredaktør (isolert)», gren `thr_013r0l8yirhv`. Ingen passord eller hemmeligheter står i rapporten.

## A. Forhåndsvisning
- Forhåndsvisning: https://id-preview-2--d741a75f-6c60-4d49-8c6e-bb89cb31ede0.lovable.app
- Innlogging: …/admin/login · Redaktør: …/admin/mat-og-drikke · Offentlig: …/mat-og-drikke og …/apningstider (+ fem andre språk)
- Testkonto: `food-editor@example.com` (syntetisk, kun i utkastets egen innlogging). Passord settes midlertidig per testkjøring og lagres ikke; MFA (TOTP) kreves ved første innlogging.
- Isolasjon som faktisk er kontrollert: egen database og innlogging på lokal tjeneste (127.0.0.1:8001, ingen produksjonsreferanse i miljøvariabler), kun syntetiske brukere, egen privat lagringsbøtte `food-drafts`, egne backend-funksjoner, deploy-hooken (`trigger-site-rebuild`) er verken kalt eller endret, ingen e-post sendes (invitasjon er simulert). `supabase/config.toml` nevner produksjonsprosjektet som statisk tekst, men brukes ikke av utkastets tjenester.

## B. Hva som er bygget
- **Rolle og tilgang:** ny rolle `food_editor`, egen `can_manage_food()` (admin eller food_editor, samme MFA-krav som redaktører). `is_editor` er ikke utvidet. Matredaktør lander på Mat og drikke og avvises fra Innsendinger.
- **Én kilde:** `food_drafts` (redigerbar kladd per sted, optimistisk versjonering), `food_revisions` (uforanderlige, trigger-beskyttet), `food_publish_state` (én aktiv revisjon, jobbstatus separat fra innhold), `food_media` (filregister).
- **Grensesnitt (norsk, mobilvennlig):** oversikt med hurtighandlinger per sted (Åpningstider, Meny, Meny-PDF, Forhåndsvis), faner for åpningstider, meny og priser, bilder/PDF, oversettelser, forhåndsvisning og versjonshistorikk; administrator har eget tilgangspanel.
- **Åpningstider:** ukeplan, periode- og enkeltdagsunntak, stengt dag, kryssing av midnatt, validering av overlapp/umulige datoer. «Åpent nå» beregnes ved visning i Europe/Oslo, ikke ved publisering.
- **Bilder og PDF:** opplasting via `food-media` (MIME-liste, størrelsesgrense, magiske byte-sjekk), privat lagring, publisering som versjonerte filer `/generated/food/revisions/<revisjon>/<fil>` med sha256-kontroll. Ingen overskriving eller sletting av filer som en revisjon bruker.
- **Publisering:** kandidatrevisjon bygges eksplisitt (vite build + prerendering til egen mappe), HTML for 12 dokumenter kontrolleres mot revisjons-id før aktivering; feil gjenoppretter forrige versjon og beholder kladden.
- **Tilbakeføring:** oppretter ny revisjon fra en tidligere publisert, én byggejobb.
- Sentrale filer: `src/lib/food/*`, `src/pages/AdminFoodEditor.tsx`, `src/components/admin/food/*`, `scripts/publish-food-preview.ts`, `scripts/viteFoodPreviewPlugin.ts`, `scripts/import-food-content.ts`, `scripts/prerender.ts`, `src/pages/FoodDrink.tsx`, `src/pages/OpeningHours.tsx`, `supabase/functions/food-media`, `supabase/functions/food-editor-access`.
- Migreringer: `0007_food_editor_role`, `0008_food_content`, `0009_food_initial_revision`, `0010_food_media_publication_paths`, `0011_fix_food_rollback_ambiguous_status`.

## C. Visuell dokumentasjon
Faktiske skjermbilder ligger i Filer, mappen `matredaktor-skjermbilder`: 01 oversikt, 03/04 kladd og forhåndsvisning, 05 romjul over midnatt, 06 menypunkt 189 kr, 07 språkstatus, 07a bilde og PDF, 01/02 publiseringsdialog og status, 15 versjonshistorikk, 16 mobil 390 og 320 px, 02 avvist Innsendinger, 10–13 moderator/admin/invitasjon, 14 kontrollert byggfeil.

## D. Testresultater
Alle tester er kjørt mot utkastets egne, ekte isolerte tjenester, unntatt der «simulert» står.

| Test | Forventet | Faktisk | Status | Dokumentasjon |
|---|---|---|---|---|
| Innlogging som Matredaktør | Passord + MFA via /admin/login | Innlogget med TOTP | BESTÅTT | skjermbilde 01 |
| Riktig landingsside | /admin/mat-og-drikke | Landet der, fire stedskort | BESTÅTT | 01 |
| Romjulsåpningstid over midnatt | 27.12. 18.00–02.00 neste dag | Vist riktig; kl. 23.30/01.30 åpent, 02.00 stengt | BESTÅTT | 05, heiskroa-logg |
| Prisendring | 189 kr én gang, alle språk | 189 kr på seks språk | BESTÅTT | 06, 09 |
| Lagring av kladd | Lagres og gjenåpnes | Kladd versjon vist etter ny innlasting | BESTÅTT | 03 |
| Forhåndsvisning | Kladd vises, offentlig uendret | Anonym besøkende så forrige revisjon | BESTÅTT | 04, 08 |
| Alle seks språk | Samme revisjon no/en/de/nl/da/sv | Revisjon 9824b449… på alle | BESTÅTT | core-results |
| HTML før JavaScript | Prerendret HTML har nytt innhold | `data-food-revision` + 189 kr i HTML | BESTÅTT | core-results |
| Én byggejobb | Én jobb per publisering | Jobb 584375ef… (Heiskroa); to påfølgende publiseringer 5bb11755…/30b8c75a… uten kodeendring | BESTÅTT | two-publications-logg |
| Avvist tilgang til Innsendinger | Avvist | Avvist i grensesnitt og ingen rader via API | BESTÅTT | 02, authorization-results |
| Avvist endring utenfor matområdet | Arrangement, roller, SEO, ombygging, revisjoner avvist | 12/12 kontroller avvist | BESTÅTT | authorization-results |
| MFA-omgåelse via API | Avvist uten MFA | Lesing tom, media/bygg 403 | BESTÅTT | test_without_mfa |
| Eksisterende redaktørflyt | Moderator og admin som før | Begge når Innsendinger; moderator får ikke matrettigheter | BESTÅTT | 10, 11 |
| Fjerning av tilgang | Matrolle bort, øvrige roller beholdes, aktiv økt stoppes | Stoppet i åpen økt, moderatorrolle bevart | BESTÅTT | 12, 13 |
| Invitasjon | Uten ekte e-post | Simulert (`simulated_no_email`) | BESTÅTT (simulert levering) | 12 |
| Mislykket publisering | Forrige versjon står, kladd bevart, nytt forsøk mulig | Alle tre bekreftet | BESTÅTT | 14 |
| Tilbakeføring | Første import gjenopprettet som ny revisjon | Revisjon aa03833e…; feil i databasen funnet og rettet (migrering 0011) før bestått | BESTÅTT | 15 |
| To samtidige økter | Foreldet lagring avvist; kun valgt sted publiseres | Avvist; Fjellbua-kladd holdt utenfor | BESTÅTT | concurrent-results |
| Oversettelsesstatus | Endring gir «trenger gjennomgang» | Vist og lagret; regresjonsfeil rettet | BESTÅTT | 07 |
| Åpningstider, tilleggstester | Unntak etter hverandre, enkeltunntak i periode, stengt dag, midnatt + stengt dag, 31.12→1.1, sommertid begge veier, tilbake til ukeplan, motstridende intervaller | 13 enhetstester | BESTÅTT | openingHours.test.ts |
| Ugyldig uttrekk avbryter bygget | Ingen hardkodet reserve | Parsing kaster, bygget stopper | BESTÅTT | content.test.ts |
| Mobil og tilgjengelighet | Ingen horisontal rulling, etiketter, tastatur | 390 og 320 px uten rulling, 0 felt uten etikett, fokus via Tab | BESTÅTT | 16 |
| Kontrastmåling WCAG AA | Måling av alle farger | Ikke målt med verktøy | IKKE KJØRT | – |
| Bygg og prerendering | Hele nettstedet | Alle 554 sitemap-adresser prerendret | BESTÅTT | publiseringslogg |
| Testpakke | Alle tester grønne | 519/519 | BESTÅTT | vitest |
| Ekte Cloudflare-publisering | – | Ikke tillatt | IKKE KJØRT | – |

## Statisk HTML over tid
Første HTML inneholder alle nåværende og fremtidige datounntak, så en fremtidig dato krever ikke ny publisering. Når et unntak er passert, skjuler nettleservisningen det ut fra dagens dato. Ved neste vanlige bygg forsvinner det også fra HTML. «Åpent nå» beregnes alltid i nettleseren.

## E. Før eventuell produksjonssetting (prioritert)
Nødvendig:
1. Godkjenn og kjør migrering 0007–0011 (følger med når utkastet godtas).
2. Kontroller eksisterende roller i produksjonen (`user_roles`) før `food_editor` tildeles.
3. Erstatt utviklingsbyggeren (`/_matredaktor/publish` finnes bare i utviklingsmodus) med produksjonens kø: `request_food_publish` bør legge et krav i `site_rebuild_state`, og Cloudflare-bygget må bygge den ventende kandidaten, kontrollere HTML og kalle `complete_food_publish`. `trigger-site-rebuild` er ikke endret.
4. Bestem lagring for publiserte filer i produksjonsbygget (versjonerte filer fra privat bøtte).
5. Distribuer `food-media` og `food-editor-access`.
6. Førstegangsimport (`scripts/import-food-content.ts`) én gang; deretter er databasen eneste kilde.
7. Opprett den ekte matredaktøren og send invitasjon etter egen godkjenning.
8. Verifiser etter produksjon: innlogging, én publisering, HTML på seks språk.
9. Tilbakeføring: sett aktiv revisjon tilbake via «Gjenopprett», eller fjern rollen og bygg forrige commit.
Miljøvariabler (navn og formål): `VITE_FOOD_BUILD_REVISION` (valgfri revisjonskontroll i bygget), `BJORLI_DIST_DIR` (byggmappe for kandidat).
Kostnader: ingen nye betalte tjenester; noe mer byggetid per publisering.
Valgfritt: kontrastmåling med verktøy, automatisk opprydding av gamle kladdefiler.

## F. Bekreftelse på produksjonsstatus
| Kontrollpunkt | Status |
|---|---|
| Produksjonsnettstedet er uendret | Bekreftet (ingen publisering eller deploy-hook brukt) |
| Ingen merge eller commit til main | Bekreftet (kun utkastgrenen) |
| Ingen produksjonsdeploy utløst | Bekreftet |
| Ingen endringer i produksjonsdatabasen | Bekreftet (migreringer kun i utkastets database) |
| Ingen endringer i produksjonens autentisering | Bekreftet |
| Ingen ekte brukerkonto opprettet | Bekreftet (kun @example.com) |
| Ingen ekte invitasjon sendt | Bekreftet |
| Ingen endringer i produksjonens bildelagring | Bekreftet |
| Ingen migrering bort fra Lovable | Bekreftet |
| Ingen endringer i eksisterende arrangementsflyt | Bekreftet (policyer uendret) |
| Ingen endringer i heistider | Bekreftet |
| Ingen endringer i offentlig URL-struktur eller SEO-oppsett | Bekreftet (samme 554 sitemap-adresser) |
