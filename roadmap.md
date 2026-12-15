# Roadmap

- [x] Fase 7 (Claude Code, gren claude/keen-dijkstra-o5madg): bildelenker 600 s med serverkontrollert fornyelse ved bildefeil, avviste redaktørlagringer vises ikke som vellykket. Ikke deployet. Rapport: docs/security/fase7-claude-code-sluttrapport.md. [ ] Eiers manuelle MFA-tester. [ ] Avklar konto fra 07.07.
- [x] Fase 5 trinn 3–4: MFA håndheves i databasen (is_editor, 19 policyer, siste-admin-trigger) og i Edge-funksjonene (ai-event-assist, trigger-site-rebuild). Eier bekreftet /admin med to-trinns kode. Rapporter: fase5-trinn3/trinn4.
- [x] Fase 6: public access i produksjon (4db9023). [ ] Bildelenker 600 s: venter på godkjenning av forslag. [ ] To manuelle MFA-tester hos eier.
- [x] Fase 2 sikkerhet (5 funn) klargjort og testet isolert: has_role kun egen rolle, bildelenker 600 s, weather/services/seo_meta/privilegier. Rapport i docs/security/fase2-sikkerhetsutbedring-2026-11-24.md.
- [ ] Fase 2 – produksjonssetting (migrasjoner, funksjonsdeploy, ny skanning): venter på eiers godkjenning.

- [x] Sikkerhet: reversible SQL-forslag for weather_snapshot/seo_meta/services, 12 lokale PostgreSQL-testgrupper, 250 eksisterende tester, 396 nettleseråpninger og separat analyse av 13 linterfunn. Ingen produksjonsendring.
- [ ] Sikkerhet – produksjonssetting og full etterkontroll: venter på eiers godkjenning av testresultater; isolert deployet vær/auth/publisering og ferdig produksjons-HTML ikke verifisert. Separat MFA-servergap krever egen godkjenning.

- [x] Eierbekreftede skisenter-/langrennsfakta på seks språk: felles fakta, skisenter/langrenn/løypekart/vær, sesongpresiseringer, delt Skiappen-kart og prerenderseksjoner. 208 tester bestått; 192 nettleserkombinasjoner kontrollert. Ingen publisering, push eller grenbytte.
- [ ] Faktaupdate – full produksjonseksport og ekte skjermleser: ikke tilgjengelig i dette miljøet; første HTML-seksjoner testet lokalt, men ferdige produksjonsfiler gjenstår.

- [x] Reduser forsideavstander og kontroller mobil, nettbrett og desktop.

- [x] Gjennomgå PR #25 (tilbakestilling av passord)
- [x] E-post for nytt passord lenker til /admin/reset-password/#token_hash=…&type=recovery
- [ ] Test en ekte e-post for nytt passord (venter på at brukeren ber om en)
- [x] Redaktører kan redigere innsendte arrangementer på /admin/innsendinger (med justeringer: reviewed_by urørt, trigger kontrollert, bildehåndtering, publisering/engelsk)
- [x] Nettlesertest som innlogget redaktør (kjørt i delt database med merkede testdata, ryddet)
- [x] Arrangementsbilder vises uten beskjæring (contain) overalt + forstørret visning på detaljside

- [x] Redesign etappe 1: farger, skrift, meny, hero, snarveier, rekkefølge
- [x] Redesign etappe 2: forsidens seksjoner
- [ ] Redesign etappe 3: undersider og WCAG-kontroll (påbegynt: kontrast, mobilbredde, Escape i meny fikset; gjenstår manuell skjermleser, sommer/vinter-bilder, før/etter)

- [x] Kjøpsveiledning for sesongkort: inngang, dialog og karusell (skjult, flagg false)
- [ ] Aktiver sesongkortveiledningen (venter på godkjente steg, bilder, lyd/video med undertekster)
- [x] Forsideprøve: Fraunces, full hero (sommer/vinter), sammenligning rød/fjellblå knapp, før/etter-bilder (venter på godkjenning)
- [ ] WCAG 2.1 AA for alle designendringer: forsiden verifisert automatisk; navbar ved 200 % tekst på mobil og manuell skjermleser gjenstår

- [x] Fjern logo fra vinterhero (cache-sikkert, full kvalitet, før/etter desktop+mobil, ikke publiser)
- [x] Søket «bjorli»: undersøk rendret side/sesong/fallback/sitemap, H1 forside (vinter/sommer) + personvern på 6 språk, llms.txt-format, 5 lange titler, test+bygg
- [x] Spisestedene A–D samlet: Mat og drikke, T-Kroken→Bjorli Fjellkafe, bilder, nyhet (utkast), 15 kalenderoppføringer (utkast), flere kategorier gjennom hele flyten. Ingen publisering.
- [x] Oppfølging: fire eksisterende oppføringer dokumentert, plakater/delingsbilde, skjemaetiketter, parkering og skiskole rettet; 175 tester og 45 axe-visninger bestått. Ingen publisering.
- [ ] Fullt produksjonsbygg med aktivert program: venter på full isolert byggkontroll; automatisk preview-bygg alene dokumenterer ikke prebuild/postbuild.
- [ ] Kart: eier må bekrefte P2/Fjellkafe versus «Bjorli Toppen» før kartnavn/vilkår oppdateres.
- [ ] Innlogget kompatibilitetsrunde: venter på isolert backend-test uten produksjonsendringer og vanlig moderering av Pray for Snow.

- [x] Morki Lodge på overnattingssiden (alle språk, eget bilde, GA4-klikk)

- [x] Skiappen-kart i «Langrenn og løypekart» (alle språk)
- [x] Løypeoversikt under Skiappen: åtte løyper, seks språk, profil/GPX, klargjort første HTML, 189 tester og 48 axe-visninger. Ingen publisering.
- [ ] Løypeoversikt – ferdig produksjons-HTML og ekte skjermleser: venter på full automatisk eksport/prerender i byggmiljø og VoiceOver/NVDA-kontroll.

- [x] Fnugg driftsstatus: felles resolveOperationalState (sesong, heistall, ferskhet, API-feil), seks språk, tester og nettleserkontroll. Ingen publisering.

- [x] Webkamera 7 (høyre linse): kort bak forhåndsvisningsflagg, høyrefilter og arkivbehandling med 16 tester, SQL-forslag og rapport i docs/webcam7/. Ikke aktivert.
- [x] Webkamera 7 – migrering og funksjonsdeploy (10.12, kjører hvert 5. min).
- [ ] Webkamera 7 – etter ett døgns observasjon: flagg på, fjern testbilde, publiser (venter på observasjon og eiers godkjenning).
- [ ] Bekreft nattlig `source_empty` som årsak til kamera 6-feilraten (les last_error etter kl. 23).

- [x] Matredaktør: isolert forhåndsvisning ferdig testet (docs/matredaktor/rapport.md). Venter på egen godkjenning før produksjon.
- [x] Matredaktør: produksjonsklar publiseringsintegrasjon med lokal deploykontroll og samtidighets-/feilhåndtering; ekte Cloudflare ikke kjørt.
- [x] Matredaktør: produksjonsklar publisering og tilbakeføring av bilder og PDF, med private kladder.
- [x] Matredaktør: fullfør innholds-, HTML-, sitemap- og WCAG 2.1 AA-kontroller og oppdater rapport/testmatrise.
- [x] Matredaktør: sikker engangsside der eier setter eget passord og registrerer egen autentikator for food-editor@example.com, med klikkbare lenker.
- [x] Matredaktør: produksjonsklar gjennomførings- og tilbakeføringsplan med kostnadsoverslag; ingen bevisst aktivering mot produksjon.
- [ ] Matredaktør: fjern delt FOOD_PUBLIC_SITE_URL via hovedchatten og kontroller det eksterne bygget som kan ha startet etter uventet `triggered`-svar.
- [x] Matredaktør: skjul/gjenopprett/erstatt bilder med fast plass; byggekilde uten service-nøkkel (`food-build-source`); avklaringsrapport del H.
- [x] Matredaktør: avsluttende isolert verifisering (medier via byggekilde, fallback-sperre, skjulte bilder, del I i rapporten).
- [ ] Matredaktør: Cloudflare-oppsett (FOOD_BUILD_FROM_DATABASE, FOOD_BUILD_SOURCE_URL, FOOD_BUILD_TOKEN) og kontroll av autobygg fra main i `bjorli-staging` (venter på eier).
- [ ] Matredaktør: faktisk produksjonssetting og Cloudflare-verifisering (venter på separat godkjenning).
- [ ] Webkamera 7: publisering til bjorli.no ble avbrutt to ganger og er ikke kjørt.

- [x] Matredaktør – lagrefeil: rotårsak `unknown_food_venue` (tom `food_venues`), gjenskapt isolert og rettet i produksjon 15.12 (migrasjon 0014). Venter på eiers bekreftelse av lagring onsdag 10.00–17.00.
- [ ] Matredaktør – feilretting B/C/D (feilmeldinger, rulling/fokus, åpningstidstekster, «Test åpningstidene dine», testrester, ekte invitasjoner, food-public-regel, avhengighetskontroll, ren-installasjonstest): pågår i utkastet «Matredaktør – feilretting». Ingen produksjonsendring uten ny godkjenning.
  - [x] Kode og isolerte tester ferdig i lokal grein `fix/matredaktor-claude` (rapport: docs/matredaktor/rapport-feilretting-claude.md, anbefaling CONDITIONAL GO). Ikke pushet, ikke i produksjon.
  - [x] Lesende produksjonskontroll 15.12 bestått (0014, MFA-objekter, food-drafts, nøkkelnavn). Anbefaling oppgradert til GO etter gjennomgang.
  - [ ] Utrulling + etterkontroll; deretter ny invitasjon til Simona med den nye knappen (eiers beslutning).
  - [ ] Egne godkjenninger: MFA-grunnlag og `food-drafts` som migrasjoner, fjerning av `food-public`-regelen.
- [ ] Sikkerhetsvarsler: bildelenker 1 t og has_role-funnet håndteres etter matredaktøren (eiers beslutning 15.12).
