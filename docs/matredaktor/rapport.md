# Matredaktør – leveranserapport (isolert utkast)

Dato: 14.12.2026. Utkast: «Matredaktør (isolert)». Ingen passord, MFA-hemmeligheter eller engangsnøkler står i rapporten.

## A. Forhåndsvisning og sikker testing

- [Åpne utkastets forhåndsvisning](https://id-preview-2--d741a75f-6c60-4d49-8c6e-bb89cb31ede0.lovable.app)
- [Innlogging](https://id-preview-2--d741a75f-6c60-4d49-8c6e-bb89cb31ede0.lovable.app/admin/login)
- [Matredaktør](https://id-preview-2--d741a75f-6c60-4d49-8c6e-bb89cb31ede0.lovable.app/admin/mat-og-drikke)
- [Mat og drikke](https://id-preview-2--d741a75f-6c60-4d49-8c6e-bb89cb31ede0.lovable.app/mat-og-drikke) og [Åpningstider](https://id-preview-2--d741a75f-6c60-4d49-8c6e-bb89cb31ede0.lovable.app/apningstider), med tilsvarende sider på engelsk, tysk, nederlandsk, dansk og svensk.
- Testkonto: `food-editor@example.com`, en syntetisk konto som bare finnes i utkastet. Eier får en separat, tidsbegrenset engangslenke i chatten. Der velger eier eget passord og registrerer egen autentikator. Lenken kan bare brukes én gang; verken passord eller MFA-hemmelighet lagres i kode eller rapport.

### Faktisk kontrollert isolasjon

- Database og innlogging: lokal, isolert tjeneste på `127.0.0.1:8001`; syntetiske brukere og testdata. Ingen migrering eller dataendring er kjørt mot prosjekt `bbcondnkfxkylfmlektf`.
- Lagring: egen privat bøtte `food-drafts`; utkastets øvrige bøtter er også lokale. Backend-funksjonene er egne isolerte instillinger.
- E-post: ingen ekte e-post eller invitasjon er sendt. Den eksisterende invitasjonspanelet returnerer `simulated_no_email`.
- `supabase/config.toml` nevner produksjonsprosjektet som statisk konfigurasjon, men utkastets kjørende tjenester bruker den lokale backenden.
- **Avvik 1:** `FOOD_PUBLIC_SITE_URL=http://127.0.0.1:4173` ble feilaktig lagret som delt prosjekthemmelighet. Den kan ikke slettes fra et utkast og må fjernes fra prosjektinnstillingene via hovedchatten. Produksjonsfunksjonen har ingen lokal reserve og krever en eksplisitt HTTPS-adresse.
- **Avvik 2:** én isolert køtest mot `trigger-site-rebuild` svarte `200 triggered`. En deploy-hook var derfor konfigurert, og et eksternt Cloudflare-bygg kan ha startet. Alle videre hook-kall ble stoppet. Ingen matdata ble sendt, og utkastet er ikke merget, men byggets status og produksjonsnettstedet kan ikke bekreftes herfra.

## B. Hva som er bygget

- **Avgrenset rolle:** `food_editor` og egen `can_manage_food()` med samme MFA-krav som eksisterende redaktører. `is_editor` er ikke utvidet. Matredaktør avvises fra Innsendinger og arrangementslagring.
- **Én autoritativ kilde:** redigerbar kladd per sted med optimistisk versjonering; uforanderlige publiserte revisjoner; én aktiv revisjon; publiseringsstatus og jobbdata separat fra innholdet. Ett steds publisering inkluderer bare den kladden og ikke andre steders arbeid.
- **Norsk, mobilt grensesnitt:** fire hurtighandlinger per sted og faner for generelt, åpningstider, meny/priser, bilder/PDF, språk, forhåndsvisning og historikk.
- **Åpningstider:** ukeplan, perioder, enkeltunntak, stengt dag, midnatt og konfliktvalidering. «Åpent nå» beregnes i Europe/Oslo ved visning, ikke ved publisering.
- **Private originaler og versjonerte publiserte filer:** opplasting kontrollerer MIME, størrelse og magiske byte. Bygget kontrollerer filregister, type, byteantall og sha256 før det skriver nye filer under `/generated/food/revisions/<revisjon>/<fil>`. Eksisterende filer overskrives ikke; private `draft:`-referanser i kandidater avvises.
- **Produksjonsklar byggeinngang:** `bun run build` kjører `scripts/build-site.ts`. Med `FOOD_BUILD_FROM_DATABASE=1` henter et vanlig kodebygg aktiv revisjon fra databasen, mens en kandidatjobb bare henter den entydige ventende kandidaten. Dermed kan ikke et senere kodebygg tilbakestille matinnholdet til førsteimporten.
- **Én jobb for alle språk:** samme bygg eksporterer CMS, genererer sitemap/headers, kjører Vite og prerenderer alle språk. Tolv mat-HTML-dokumenter og React-uttrekket kontrolleres mot samme revisjons-id før deploy. Kandidaten aktiveres først når den faktisk deployed HTML-en på alle tolv adresser er kontrollert av `food-deploy-verify`.
- **Eksisterende kø gjenbrukes:** matpublisering og tilbakeføring bruker `site_rebuild_state` og `trigger-site-rebuild` med egne årsaker og mat-autorisasjon. Arrangementsflytens årsak og MFA-kontroll er beholdt. 60 sekunders atomisk claim, varig pending-flagg, hook-feil og tidsavbrudd har egne tester.
- **Feil og tilbakeføring:** byggfeil markerer bare kandidaten som feilet; aktiv revisjon og kladd blir stående. Tilbakeføring oppretter en ny kandidat fra historikken, bygger gamle filreferanser på nytt og aktiverer først etter samme kontroll.

Sentrale tillegg: `scripts/build-site.ts`, `scripts/lib/foodBuild.ts`, `supabase/functions/_shared/foodDeployment.ts`, `supabase/functions/_shared/siteRebuild.ts`, `supabase/functions/food-deploy-verify`, `supabase/functions/food-test-access`, `src/pages/AdminFoodTestAccess.tsx`. Migreringer: 0007–0013.

## C. Faktiske skjermbilder

Alle bildene er tatt fra faktisk nettleserkjøring i utkastet. Hele samlingen ligger i Filer under `matredaktor-skjermbilder`.

- [Redaktørens oversikt](sandbox:/mnt/documents/matredaktor-skjermbilder/01_matredaktor_oversikt.png)
- [Kladd lagret](sandbox:/mnt/documents/matredaktor-skjermbilder/03_kladd_lagret.png)
- [Forhåndsvisning av kladd](sandbox:/mnt/documents/matredaktor-skjermbilder/04_kladd_forhandsvisning.png)
- [Romjul over midnatt](sandbox:/mnt/documents/matredaktor-skjermbilder/05_romjul_over_midnatt.png)
- [Menypunkt 189 kr](sandbox:/mnt/documents/matredaktor-skjermbilder/06_menypunkt_pris_189.png)
- [Bilde og PDF](sandbox:/mnt/documents/matredaktor-skjermbilder/07a_bilde_og_pdf.png)
- [Avvist fra Innsendinger](sandbox:/mnt/documents/matredaktor-skjermbilder/02_avvist_innsendinger.png)
- [Kontrollert byggfeil](sandbox:/mnt/documents/matredaktor-skjermbilder/14_kontrollert_byggfeil.png)
- [Revisjonshistorikk](sandbox:/mnt/documents/matredaktor-skjermbilder/15_revisjonshistorikk.png)
- [Mobil 390 px](sandbox:/mnt/documents/matredaktor-skjermbilder/16_mobil_390.png) og [mobil 320 px](sandbox:/mnt/documents/matredaktor-skjermbilder/16_mobil_320.png)
- [Sikker engangsside](sandbox:/mnt/documents/matredaktor-skjermbilder/17_sikker_engangsside.png)
- [Eier registrerer egen autentikator](sandbox:/mnt/documents/matredaktor-skjermbilder/18_testkonto_egen_mfa.png)
- [Sluttkontroll av revisjonshistorikk](sandbox:/mnt/documents/matredaktor-skjermbilder/19_sluttkontroll_historikk.png)
- [Sluttkontroll av offentlig meny](sandbox:/mnt/documents/matredaktor-skjermbilder/20_sluttkontroll_offentlig_meny.png)

## D. Fullstendig testmatrise

Kun statusene BESTÅTT, FEILET og IKKE KJØRT brukes. En lokal statisk server brukes til å teste faktisk HTTP- og HTML-kontroll; dette er ikke merket som ekte Cloudflare.

| Test | Forventet | Faktisk resultat | Status | Dokumentasjon |
|---|---|---|---|---|
| A. Innlogging som matredaktør | Passord + MFA | Faktisk TOTP-innlogging og riktig landing på fire stedskort | BESTÅTT | 01, 17, 18 |
| B. Redigere og lagre kladd | Kladd gjenåpnes, offentlig uendret | Versjon og innhold bevart etter reload; anonym så forrige revisjon | BESTÅTT | 03, 04, 08 |
| C. Romjul over midnatt | 27.12. 18.00–02.00 neste dag | 23.30 og 01.30 åpent, 02.00 stengt; riktig i første HTML | BESTÅTT | 05, openingHours.test.ts |
| D. Menypris og PDF | 189 kr og valgt PDF på alle språk | 189 kr i React/HTML på seks språk; gyldig PDF publisert | BESTÅTT | 06, 07a, 09 |
| E. Én samlet jobb | Alle seks språk i én jobb | Tolv mat-HTML-dokumenter fra samme kandidat og jobb-id | BESTÅTT | bygg- og deploylogg |
| F. To påfølgende publiseringer | Ingen kodeendring mellom | Revisjon 5bb11755… og 30b8c75a… publisert i hver sin jobb | BESTÅTT | two-publications-logg |
| G. Avvist Innsendinger | Ingen UI- eller API-tilgang | Avvist; ingen arrangementsrader eller endringer | BESTÅTT | 02, authorization-results |
| H. MFA-omgåelse via API | Ingen tilgang uten fersk MFA | Media/bygg 403 og beskyttede data utilgjengelige | BESTÅTT | test_without_mfa |
| I. Rollefjerning i aktiv økt | Øyeblikkelig tap av mat tilgang | Gammel sesjon stoppet; moderatorrollen bevart | BESTÅTT | 12, 13 |
| J. Moderator og admin | Eksisterende rettigheter uendret | Begge når Innsendinger; moderator får ikke matrettigheter | BESTÅTT | 10, 11 |
| K. Invitasjon uten e-post | Simulert, ingen utsendelse | `simulated_no_email` | BESTÅTT | 12 |
| L. Tilbakeføring | Eldre pris/tider/bilde/PDF som ny revisjon | Opprinnelige referanser gjenopprettet; erstatninger ikke brukt | BESTÅTT | 15, rollback-logg |
| To samtidige redigeringsøkter | Foreldet lagring avvises | `edit_conflict`; bare Loftet publisert, Fjellbua-kladd bevart og ute av HTML | BESTÅTT | concurrent-results |
| Ugyldig/manglende uttrekk | Bygg stopper, ingen hardkodet reserve | Parser/bygg avbryter; aktiv revisjon og kladd bevart | BESTÅTT | content.test.ts |
| Vanlig senere kodebygg | Bruker aktiv database-revisjon | Bygget innehold aktiv revisjon, ikke førsteimporten | BESTÅTT | ordinary-build-logg |
| Eksplisitt kandidatbygg | Aktiv versjon står under bygg | Kandidat 28309a87… bygget mens aa03833e… var aktiv | BESTÅTT | production-test-logg |
| Faktisk servert deploy-HTML | Ingen aktivering før tolv svar er riktige | Før bygg: 202 `awaiting_deploy`; etter bygg: 200 `published`, 12 kontrollerte | BESTÅTT | local-deploy-logg |
| Bilde/PDF-erstatning | Nye versjonerte filer, private kladder | Erstatninger publisert og kontrollert over HTTP | BESTÅTT | replacement-logg |
| Kontrollert produksjonsbyggfeil | Feilet kandidat, forrige aktiv og kladd bevart | `failed`, aktiv 28025d82…, Heiskroa-kladd versjon 4 | BESTÅTT | 19, failure-logg |
| Nytt forsøk etter byggfeil | Ny kandidat kan fullføres | 3d872a60… publisert med tolv kontrollerte dokumenter | BESTÅTT | retry-logg |
| Endelig kandidat med komplette arrangementsdata | Ingen arrangementsadresser faller bort | 5a1f7c98… publisert; 277 `<loc>` og 554 HTML-kontroller, uten `ALLOW_MISSING_EVENTS` | BESTÅTT | final-candidate-build-logg |
| Tidsavbrudd | Utgått kandidat feiles uten å miste aktiv | Kandidat feilet, aktiv 28025d82… og pending null | BESTÅTT | timeout-logg |
| Idempotens og samtidighet | Samme nøkkel gjenbrukes, én køjobb om gangen | Samme forespørsel returnerte eksisterende jobb; fire køtester bestått | BESTÅTT | rebuild.test.ts |
| Engangsside og egen MFA | Eget passord/MFA, ingen gjenbruk | Oppsett fullført; samme lenke ga HTTP 410 `link_already_used` | BESTÅTT | 17, 18 |
| Oversettelser | Redigering krever gjennomgang | Status og sist godkjente tekst/allergener bevart; regresjon rettet | BESTÅTT | 07, content.test.ts |
| Åpningstider – alle tilleggstilfeller | Perioder, enkeltunntak, stengt, midnatt, årsskifte, DST, ukeplan, konflikter | 13 målrettede tester | BESTÅTT | openingHours.test.ts |
| Fremtidige unntak i statisk HTML | Ingen ny publisering når dato inntreffer | Gjeldende/fremtidige unntak i første HTML; avsluttede skjules | BESTÅTT | content.test.ts |
| Mobil og tastatur | 390/320 px, etiketter og fokus | Ingen horisontal rulling, 0 felt uten etikett, Tab-fokus | BESTÅTT | 16 |
| WCAG 2.1 AA tekstkontrast | 4.5:1, eller 3:1 for stor tekst | 2 783 synlige tekstpunkter i 19 visninger; 0 brudd; gradienters svakeste relevante stopp målt | BESTÅTT | contrast-results.json |
| Heistider og arrangementskilde | Ingen endring | Ingen endrede heistidsfiler eller arrangementspolicyer; endelig bygg har alle 277 adresser, og eksisterende sesongtester er grønne | BESTÅTT | git diff + testpakke |
| Sitemap og prerender | Faktisk generering uten tap av arrangementer | Endelig kandidatbygg: 277 unike `<loc>` + 277 unike hreflang-alternativer = 554 kontroller | BESTÅTT | final-candidate-build-logg |
| Full testpakke | Alle ordinære tester | 533/533 tester i 50 filer | BESTÅTT | vitest |
| TypeScript | Ingen typefeil | `oj typecheck -b --noEmit` fullført | BESTÅTT | typecheck |
| Ekte Cloudflare-publisering | Må ikke kjøres i dette oppdraget | Ikke gjennomført som kontrollert test | IKKE KJØRT | – |
| Ingen aktivering av produksjons-hook | Hook skal ikke kalles | Én isolert køtest ga uventet `triggered`; eksternt bygg kan ha startet | FEILET | Avvik 2 |

### Statisk HTML over tid

Første HTML inneholder alle gjeldende og fremtidige datounntak. Nettleseren velger riktig rad etter dato og beregner «åpent nå» dynamisk. Når datoen inntreffer eller unntaket utløper, kreves derfor ingen ny publisering. Avsluttede unntak skjules i visningen og fjernes fra HTML ved neste ordinære bygg.

### Faktisk sitemap-generering og 277 → 276 → 277

`scripts/build-sitemap.ts` bygger adressene fra felles ruter, CMS-innhold og arrangementer som er publisert etter eksisterende regler. Prerenderingen kontrollerer både hver `<loc>` og dens unike hreflang-alternativer. Derfor er 554 kontroller lik 277 + 277, ikke 554 unike sitemap-adresser.

En mellomliggende kandidatkjøring viste 276 + 276 fordi testkommandoen hadde satt `ALLOW_MISSING_EVENTS=1` mens arrangementsfunksjonen svarte 401 via den beskyttede forhåndsvisningsadressen. Den kjøringen utelot `/arrangementer/vinterkonsert-i-bjorli-kirke-05000000/` og var derfor ikke gyldig som full nettstedskontroll. Både det vanlige sluttbygget og den endelige kandidaten ble derfor kjørt mot utkastets lokale arrangementsfunksjon **uten** dette unntaket. Resultatet er 277 unike adresser inklusive konserten og 554 kontrollerte HTML-adresser. Matendringen har ikke endret URL-er eller SEO-regler.

## E. Teknisk gjennomførings- og tilbakeføringsplan

### Før produksjon

1. Kontroller det eksterne bygget som kan ha blitt utløst, og fjern den delte testverdien `FOOD_PUBLIC_SITE_URL` via hovedchatten.
2. Godkjenn utkastet først etter egen gjennomgang. Da følger migreringene 0007–0013 med automatisk; utkastets testbrukere, kladder og testdata flyttes ikke.
3. Kontroller eksisterende produksjonsroller før en ekte person får `food_editor`. Ikke bruk den syntetiske testkontoen i produksjon.
4. Distribuer `food-media`, `food-editor-access`, `food-deploy-verify` og den endrede `trigger-site-rebuild` etter egen godkjenning. `food-test-access` skal ikke distribueres til produksjon; den nekter kjøring når backend ikke er lokal, men koden bør likevel holdes utenfor produksjonsdeploy.
5. Sett produksjonshemmeligheten `FOOD_PUBLIC_SITE_URL=https://bjorli.no`. Behold `CLOUDFLARE_DEPLOY_HOOK_URL` kun i backend.
6. Cloudflare-bygget må kjøre `bun run build` med `FOOD_BUILD_FROM_DATABASE=1` og beskyttede bygghemmeligheter for `SUPABASE_URL` og `SUPABASE_SERVICE_ROLE_KEY`. Service-nøkkelen skal aldri ha `VITE_`-prefiks eller nå nettleseren.
7. Kjør førstegangsimport én gang. Deretter er databasen eneste kilde. Testkontoen og eksempeldataene i utkastet skal ikke gjenskapes.
8. Opprett den ekte matredaktøren og send invitasjon først etter egen godkjenning.

### Produksjonsflyt og etterkontroll

1. Matredaktøren lagrer kladd og velger Publiser. Kandidaten og jobb-id opprettes atomisk; køen ber om ett Cloudflare-bygg.
2. Bygget bruker kun pending-kandidaten og kontrollerer tolv matdokumenter lokalt. Et annet ordinært bygg uten pending-kandidat bruker aktiv revisjon.
3. Nettleseren spør `food-deploy-verify` til den deployed HTML-en viser riktig kandidat på alle tolv adresser. Først da aktiveres revisjonen. Redaktøren må holde siden åpen eller åpne den igjen for å fullføre denne bekreftelsen; jobbstatusen er varig og gjenopptas.
4. Kontroller pris, åpningstider, bilde/PDF, første HTML og React på alle seks språk. Kontroller også et par arrangementsider og heistider etter første produksjonsbygg.
5. Hvis siden lukkes eller deploy er sen, fortsetter status som `publishing`. Etter 30 minutter kan den utløpte kandidaten markeres feilet uten å endre aktiv versjon; redaktøren kan forsøke på nytt.

### Tilbakeføring

- Innhold: velg en tidligere revisjon i historikken og «Gjenopprett». Dette oppretter en ny kandidat med gamle innholds- og filreferanser og krever samme tolv-siders kontroll.
- Ved bygg-/deployfeil: ikke aktiver kandidaten. Siste aktive revisjon og private kladdfiler blir stående; rett årsaken og start nytt forsøk.
- Ved tilgangsproblem: fjern personens `food_editor`-rolle. Eksisterende sesjoner avvises ved neste kontroll.
- Kode: rull tilbake den godkjente utkastsendringen gjennom vanlig kontrollert kodeprosess. Dette sletter ikke publiserte revisjoner eller filer.

### Driftskostnader

Ingen nye betalte tjenester er nødvendige. Kostnadsdriverne er én ekstra full Cloudflare-byggejobb per matpublisering/tilbakeføring, noe mer databaselagring for private originaler og versjonerte offentlige filer i bygget, samt HTTP-kontroll av tolv sider per publisering. Faktisk pris avhenger av eksisterende Cloudflare-/Supabase-avtale og er ikke målt.

## F. Bekreftelse på produksjonsstatus

| Kontrollpunkt | Faktisk status |
|---|---|
| Produksjonsdatabase og produksjonsinnlogging endret | Nei; kun lokal isolert backend er brukt |
| Produksjonslagring endret | Nei; kun utkastets private lagring er brukt |
| Merge til main | Nei |
| Ekte brukerkonto eller invitasjon | Nei; kun syntetiske `@example.com`-kontoer |
| Produksjonskode eller URL/SEO-regler merget | Nei |
| Deploy-hook aldri aktivert | **Kan ikke bekreftes:** ett uventet `triggered`-svar er registrert |
| Produksjonsnettstedet uendret | **Kan ikke bekreftes herfra:** eksternt bygg kan ha startet |
| Ekte Cloudflare-publisering kontrollert | IKKE KJØRT |
| Arrangementsflyt, heistider, offentlig URL-struktur og SEO-regler endret i kode | Nei |
| Delt testverdi som må ryddes | `FOOD_PUBLIC_SITE_URL` må fjernes via hovedchatten |

Stoppunktet er ferdig testet forhåndsvisning. Ingen bevisst produksjonspublisering eller aksept av utkastet er utført.

## G. Ferdigstillingsrunde 14.12.2026 (beslutningsgrunnlag)

### 1. Forbedret i denne runden
- **Åpningstider:** datounntak vises som sammenleggbare rader (ukedag, dato, tid med «+1 dag», merknad, «Rediger»). Kommende unntak sorteres etter dato; utløpte ligger i en egen sammenleggbar «Utløpte datounntak». Nye knapper «Dupliser» og «Kopier til flere dager» (periode og/eller enkeltdatoer, også over nyttår). Validering, periodeunntak og over-midnatt er uendret.
- **Fast handlingslinje** nederst i redigeringsområdet: Forkast endringer, Lagre kladd, Forhåndsvis, Publiser, med status for ulagrede endringer, sist lagret, publiseringsstatus og antall feil. På mobil slipper linjen taket mens et felt har fokus, så skjermtastaturet aldri får den over feltet; felter får ekstra rullemarg.
- **Serveringskort:** representativt bilde (aldri menyforsiden), status beregnet dynamisk i Europe/Oslo («Åpent nå · stenger kl. 16.00», «Åpner kl. 18.00», «Stengt i dag», «Åpningstid ikke registrert»), dagens tid, neste unntak, upubliserte endringer og sist oppdatert. Hurtighandlingene heter nå Rediger åpningstider, Rediger meny, Oppdater meny-PDF og Forhåndsvis. Manglende tider tolkes aldri som stengt (egen test).
- **Bilder – rotårsaker:** (a) Fjellkafes siste «bilde» var menyens forside (`menu`), som redaktøren behandlet som vanlig bilde uten kjent fil → ødelagt. Den vises nå bare som del av meny-PDF. (b) Heiskroas røde flate var et syntetisk erstatningsbilde fra tidligere erstatnings-/tilbakeføringstest som lå i aktiv testversjon og kladd. Testkladdene er forkastet og den opprinnelige importversjonen gjenopprettet som ny versjon `ce257975`. (c) Loftet har ikke noe verifisert bilde i prosjektet; kortet viser nøytral plassholder «Legg til bilde». Ingen nye AI- eller stockbilder.
- **Bildehåndtering:** velg hovedbilde, legg til, erstatt, flytt opp/ned, fjern, forhåndsvis og rediger alternativ tekst på alle seks språk. Originalfiler slettes aldri. Begrensning: nettsiden har faste bildeplasser; fjernes et bilde med fast plass, vises det opprinnelige bildet der igjen, og nye bilder for Loftet vises i redaktøren men har ingen plass på den offentlige siden ennå.
- **Norsk grensesnitt:** filvelgere er norske knapper (Velg PDF / Last opp ny meny / Legg til bilde / Erstatt bilde / Fjern bilde, «Ingen fil valgt»). Revisjons-ID-er, rå byggfeil og interne navn er fjernet fra meldinger og historikk.
- **Forhåndsvisning:** tydelig merke KLADD (ulagret/lagret), PUBLISERT eller TIDLIGERE VERSJON; dato starter på dagens dato; «Tilbake til …» returnerer til samme fane og rulleposisjon.

### 2–4. Testresultater denne runden
| Test | Type | Status |
|---|---|---|
| Kortstatus, sortering/historikk, kopiering, periode over nyttår (`editorTools.test.ts`, 5 tester) | Automatisk | BESTÅTT |
| Hele testpakken: 51 filer / 538 tester | Automatisk | BESTÅTT |
| TypeScript (plattformens kontroll etter endring) | Automatisk | BESTÅTT |
| Tre datounntak lagt inn via «Kopier til flere dager», sortert 24.–25.–31.12. | Ekte nettleser, isolert backend | BESTÅTT |
| Ingen «No file chosen»; 3 × «Ingen fil valgt» | Ekte nettleser | BESTÅTT |
| Ingen ødelagte bilder i redaktøren; Loftet plassholder | Ekte nettleser | BESTÅTT |
| Forhåndsvisning merket «unsaved», tilbake til samme fane | Ekte nettleser | BESTÅTT |
| 320/390/430 px: ingen horisontal rulling, handlingslinje ikke sticky ved tastatur | Ekte nettleser | BESTÅTT |
| Gjenoppretting til importversjonen: ett samlet bygg, aktiv `ce257975` på norsk, engelsk og nederlandsk mat-/åpningstidsside kontrollert i bygget HTML, 277 sitemap-adresser | Isolert bygg | BESTÅTT |
| Fullt `bun run build` uten lokal arrangementskilde | Isolert | FEILET som tiltenkt: bygget nekter å bygge uten arrangementer (sikring) |
| Ny WCAG-kontrastmåling på de nye elementene | – | IKKE KJØRT (tidligere 0 brudd; nye elementer bruker eksisterende fargetokens) |
| Ekte Cloudflare-publisering | – | IKKE KJØRT |

Tidligere runder (A–L, MFA, roller, samtidighet, byggfeil, tilbakeføring, seks språk, HTML før JS) står i D og er ikke gjentatt fordi publiserings-, tilgangs- og databaselogikk ikke er endret i denne runden.

### Sitemap
554 var aldri antall adresser: det er 277 sitemap-adresser × 2 kontroller (adressen og dens hreflang-alternativer). Faktisk antall før og etter denne runden: **277**. Ingen URL-er er endret.

### 5. Produksjonsintegrasjon – status
Ferdig i koden siden forrige rapport: `trigger-site-rebuild` med årsakene `food_publish`/`food_rollback` over `site_rebuild_state` (60 s atomisk claim), `request_food_publish` → ett samlet bygg → `food-deploy-verify` → `complete_food_publish`, versjonerte filer, 30-minutters utløp, tilbakeføring og databasebasert produksjonsbygg (`FOOD_BUILD_FROM_DATABASE=1`) som hindrer at et ordinært kodebygg tar med gamle verdier. `/_matredaktor/publish` er fortsatt bare for utviklingsmodus; i Lovable-forhåndsvisning er publisering sperret. Etter produksjonssetting kan matredaktøren publisere uten GitHub, Lovable eller deg – **forutsatt** at Cloudflare-bygget får hemmelighetene i E punkt 6.

### Svar på spørsmålene
- **Hva skjer ved «Accept draft»?** Utkastets kode slås inn i hovedprosjektet, og ventende databasemigreringer (0007–0013 i journalen) kjøres på hovedprosjektets database før koden slås sammen. Feiler en migrering, stoppes aksepten.
- **Slås det sammen med main?** Ja, aksept gjør nettopp det. Hovedprosjektet synkroniseres deretter til GitHub-repoet.
- **Kjøres migreringene automatisk?** Ja. Utkastets testbrukere, kladder og eksempeldata flyttes ikke. Migreringen 0009 legger inn førstegangsimporten (verifiserte data fra eksisterende side).
- **Utløses publisering til bjorli.no?** Lovable publiserer ikke ved aksept. Men hvis Cloudflare Pages-prosjektet `bjorli-staging` bygger automatisk fra `main` i GitHub, vil push etter aksept starte et produksjonsbygg. **Kan ikke verifiseres herfra** – sjekk innstillingen «Production branch / automatic deployments» i Cloudflare før aksept.
- **Risiko for innhold, kontoer, arrangementer?** Migreringene legger bare til nye tabeller, funksjoner og rollen `food_editor`; eksisterende tabeller, brukere og arrangementer endres ikke. `trigger-site-rebuild` er endret (beholder arrangementsårsaken) og må distribueres bevisst. Risiko: et automatisk Cloudflare-bygg uten `FOOD_BUILD_FROM_DATABASE` bruker matdata fra den innsjekkede filen, som tilsvarer importversjonen – ikke gamle hardkodede priser.
- **Rekkefølge?** 1) migreringer (skjer ved aksept, før koden), 2) førstegangsimport ligger i migreringen, 3) backend-funksjoner distribueres, 4) hemmeligheter settes, 5) frontend-bygg. Frontend fungerer også før punkt 3–4, fordi offentlige sider leser den innsjekkede revisjonen og redaktøren bare er tilgjengelig for nye roller.
- **Manuelle handlinger etter sammenslåing:** fjern delt testverdi `FOOD_PUBLIC_SITE_URL` (og sett riktig verdi), sett Cloudflare-hemmelighetene, distribuer de fire funksjonene, ikke distribuer `food-test-access`, gi rollen til ekte person.
- **Uten nedetid?** Ja, alle databaseendringer er additive og offentlige URL-er uendret. Ikke verifisert i produksjon.
- **Personlig konto:** administrator logger inn, går til Mat og drikke → «Matredaktørtilgang» og registrerer e-posten. I utkastet er dette simulert; i produksjon sendes ekte invitasjon først etter din godkjenning. Personen setter eget passord og registrerer autentikator ved første innlogging.
- **Fjerne/overføre tilgang:** samme panel, «Fjern matredaktørtilgang». Andre roller beholdes, åpne økter avvises ved neste kall. Overføring = fjern den ene, inviter den andre.
- **Tilbakeføre hele implementeringen:** innhold via historikken; kode ved å gjenopprette forrige versjon i Lovable-historikken eller tilbakeføre sammenslåingen i GitHub; databasen ved en ny migrering som slår av funksjonene (tabellene kan stå urørt og ubrukt). Offentlige sider faller da tilbake til den innsjekkede revisjonen.

### 6. Driftskostnader
Uendret fra E: ingen nye betalte tjenester; ett ekstra Cloudflare-bygg per publisering.

### Anbefaling
**CONDITIONAL GO – klar under spesifiserte forutsetninger:** (1) Bekreft i Cloudflare om `bjorli-staging` bygger automatisk fra `main`, og sett `FOOD_BUILD_FROM_DATABASE=1` + bygghemmeligheter før første matpublisering. (2) Avklar avviket der en tidligere test fikk svaret «triggered» fra byggekroken, og rydd `FOOD_PUBLIC_SITE_URL`. (3) Kjør ny kontrastmåling og én ekte publisering etter produksjonssetting. Funksjonaliteten er ferdig og testet isolert; det som gjenstår, er driftsoppsett som ikke kan verifiseres fra utkastet.

---

## H. Siste tekniske avklaringer før Accept draft (14.12.2026)

Statusord: **Implementert** = koden finnes i utkastet. **Simulert** = testet mot utkastets egen backend/lokal Cloudflare-simulering. **Produksjon** = verifisert mot bjorli.no (ingenting her).

### H1. Produksjonsintegrasjon

`/_matredaktor/publish` er fortsatt bare en lokal utviklingsbro (`scripts/viteFoodPreviewPlugin.ts`). Den brukes ikke i produksjon. Produksjonsløpet er: editor → `request_food_publish` → `trigger-site-rebuild` (årsak `food_publish`) → Cloudflare-bygg (`bun run build` = `scripts/build-site.ts`) → `food-deploy-verify` kontrollerer 12 sider → `complete_food_publish` aktiverer.

| Spørsmål | Svar | Dokumentasjon | Nivå |
|---|---|---|---|
| Produksjonsklar publiseringskode ferdig | **JA**, men se rad 7 | `scripts/build-site.ts`, `scripts/lib/foodBuild.ts`, `src/pages/AdminFoodEditor.tsx` | Implementert, simulert |
| `request_food_publish` | **JA** | migrering 0008, rettet i 0012/0013 | Implementert, simulert |
| `complete_food_publish` | **JA** | 0008/0012/0013; kalles fra `food-deploy-verify` og ved byggfeil | Implementert, simulert |
| Integrasjon mot `site_rebuild_state` | **JA** | `supabase/functions/_shared/siteRebuild.ts` (60 s atomisk claim, kø) | Implementert, simulert |
| Integrasjon mot `trigger-site-rebuild` | **JA** | `supabase/functions/trigger-site-rebuild/index.ts` (årsaker `food_publish`/`food_rollback`) | Implementert; ekte hook ikke bevisst kalt |
| Bilder og PDF i produksjon | **JA** | `food-media` (privat bøtte `food-drafts`), `materializeMedia` i `foodBuild.ts` (SHA-256-kontroll, aldri overskriving), migrering 0010 | Implementert, simulert |
| Redaktøren publiserer uten GitHub-commit eller hjelp | **DELVIS → nå JA etter konfigurasjon** | Mangel funnet i denne runden: Cloudflare-bygget trengte service-nøkkelen, som ikke finnes utenfor Lovable Cloud. Rettet med ny skrivebeskyttet funksjon `food-build-source` (token `FOOD_BUILD_TOKEN`) | Implementert, simulert lokalt (se H3) |
| Én publisering = én byggejobb for seks språk | **JA** | `foodDeploymentPaths()` (12 sider), `verifyFoodBuildOutput` | Simulert |
| Senere kodepubliseringer bevarer innholdet | **JA, forutsatt** `FOOD_BUILD_FROM_DATABASE=1` i Cloudflare | Uten variabelen bygger Cloudflare fra `src/generated/food-content.json` i Git, dvs. importrevisjonen – redaktørens endringer ville da forsvinne fra nettsiden ved neste kodebygg | Simulert |
| Arrangementspublisering uavhengig | **JA** | `trigger-site-rebuild` beholder eksisterende årsaker; samme kø, egne årsaker; arrangementsflyten er ikke endret | Simulert |

### H2. Bildehåndtering

Bilder med fast plass (Fjellkafe: pizza, gjest, servering, peisestue, bakker; Heiskroa; Fjellbua) har nå tre bevisste valg: **Erstatt bilde**, **Gjenopprett originalbildet** (vises bare når bildet er erstattet) og **Skjul fra nettsiden** / **Vis bildet igjen**. «Fjern bilde» finnes bare for bilder redaktøren selv har lagt til. Et skjult bilde rendres ikke (ingen tom flate, ingen fallback til originalen); for Heiskroa/Fjellbua faller tekstkolonnen tilbake til full bredde. Prerendret HTML inneholder ingen matbilder, så første HTML og hydrert visning er like. Filer: `FoodMediaEditor.tsx`, `views.ts` (`foodImageHidden`), `editorAssets.ts` (`isFixedSlotImage`), `FoodDrink.tsx`, `types.ts`/`content.ts` (`hidden` valgfritt felt – ingen databaseendring). Tester: `imageVisibility.test.ts` (3). Nettleser: skjul/vis på pizza-bildet, ingen konsollfeil.

Kjent begrensning: skjules pizzabildet i Fjellkafe-scenen, står gjestebildet alene i sin kolonne (ikke tomt eller ødelagt, men mindre balansert).

### H3. Tester denne runden

| Test | Status |
|---|---|
| Full testpakke | BESTÅTT – 541/541 |
| Kontrast nye elementer (skjul-status, nye knapper, forklaringstekst) | BESTÅTT – 15,06:1 og 8,31:1 (krav 4,5:1) |
| Siste publiserte revisjon på alle seks språk (no, en, de, nl, da, sv), begge sider | BESTÅTT – 12/12 dokumenter har `ce257975-…` |
| HTML før JavaScript, 12 dokumenter | BESTÅTT – alle 15–16 kB med åpningstider og stedsnavn i ren HTML |
| Produksjonsbygg med `FOOD_BUILD_FROM_DATABASE=1` (service-nøkkel) | BESTÅTT |
| Produksjonsbygg via `food-build-source` uten service-nøkkel | BESTÅTT – 12/12 med riktig revisjon |
| `food-build-source` feil token → 401, ugyldig body → 400 | BESTÅTT |
| Bygg når kilden ikke svarer | BESTÅTT – stopper, generert fil gjenopprettet |
| `food-build-source` med opplastede medier | IKKE KJØRT (aktiv revisjon har ingen opplastede filer; samme kontroll som service-nøkkelstien) |
| Sitemap | 276 adresser i dette bygget fordi arrangementer var slått av lokalt (`ALLOW_MISSING_EVENTS=1`); 277 med arrangementer |
| Ekte Cloudflare-publisering | IKKE KJØRT |

### H4. Hva skjer ved Accept draft

1. **Automatisk:** koden slås sammen med main og sendes til GitHub. Databaseendringene 0007–0013 kjøres mot appens database før sammenslåingen; feiler én, stoppes godtakingen.
2. **Migreringer:** 0007 `food_editor`-rolle · 0008 tabeller, `can_manage_food`, publiserings-/kladdfunksjoner, RLS · 0009 første revisjon · 0010 mediestier · 0011 tilbakeføringsrettelse · 0012 tidsavbrudd/gjenoppretting · 0013 variabelkonflikter. Alle er additive; eksisterende tabeller endres ikke.
3. **Første revisjon:** JA, 0009 oppretter `10000000-…-000000000001` med dagens matinnhold og setter den som aktiv.
4. **Risiko for tomt innhold:** Lav. Uten databasevariabler bygger Cloudflare fra den innsjekkede filen (samme innhold som 0009). Med variablene og en feilende kilde stopper bygget i stedet for å publisere tomt. Bygget avbrytes også ved ugyldig snapshot.
5. **Backend-funksjoner som distribueres automatisk:** `food-media`, `food-editor-access`, `food-deploy-verify`, `food-test-access`, `food-build-source` og endret `trigger-site-rebuild`.
6. **Miljø/hemmeligheter:** Lovable Cloud: `FOOD_BUILD_TOKEN` (ny, minst 32 tegn), `FOOD_PUBLIC_SITE_URL=https://bjorli.no`, eksisterende `CLOUDFLARE_DEPLOY_HOOK_URL`. Cloudflare: `FOOD_BUILD_FROM_DATABASE=1`, `FOOD_BUILD_SOURCE_URL=<backend>/functions/v1/food-build-source`, `FOOD_BUILD_TOKEN` (samme verdi). Ingen service-nøkkel i Cloudflare.
7. **Manuelt etterpå:** sette variablene over; fjerne den delte `FOOD_PUBLIC_SITE_URL` hvis den peker feil; tildele `food_editor` til matansvarlig og la henne registrere MFA; slå av `food-test-access` eller la den være (den virker bare med gyldig engangsnøkkel).
8. **Verifisere første produksjonspublisering:** endre én synlig testverdi som eier har godkjent, publiser, vent på Cloudflare-bygg, sjekk at editoren viser «Publisert», og at alle 12 sider har samme `data-food-revision` i Vis kilde. Tilbakefør deretter til forrige versjon og sjekk igjen.
9. **Tilbakeføring ved feil:** innholdsfeil → «Gjenopprett forrige versjon» i editoren. Kodefeil → forrige deploy i Cloudflare (Rollback). Databasen trenger ikke tilbakeføres; tabellene er nye og kan stå ubrukt. `FOOD_BUILD_FROM_DATABASE` fjernes for å bygge fra Git igjen.

**Er det trygt hvis Cloudflare bygger automatisk rett etter GitHub-synk?** JA, med forbehold. Uten de nye Cloudflare-variablene bygges nettsiden fra Git med samme matinnhold som i dag, og bygget kaller ingen produksjonsfunksjoner. Eneste synlige endring er koden for skjul-bilder (ingen effekt uten `hidden`) og de nye admin-sidene bak innlogging. Det som ikke kan verifiseres herfra, er om Cloudflare-bygget har `ALLOW_MISSING_EVENTS` eller andre egne variabler som endrer oppførselen – det må sjekkes i `bjorli-staging`.

### H5. Gjenstående produksjonsavhengigheter

| # | Avhengighet | Ansvar | Prioritet | Handling |
|---|---|---|---|---|
| 1 | Avklare om `bjorli-staging` bygger automatisk fra main, og byggkommando | Eier | Høy | Les Cloudflare → Settings → Builds |
| 2 | Cloudflare-variabler (`FOOD_BUILD_FROM_DATABASE`, `FOOD_BUILD_SOURCE_URL`, `FOOD_BUILD_TOKEN`) | Eier | Høy | Legges inn etter Accept draft |
| 3 | `FOOD_BUILD_TOKEN` og `FOOD_PUBLIC_SITE_URL` i Lovable Cloud | Lovable (hovedchat) | Høy | Settes etter godkjenning |
| 4 | Kontroll av den uventede `triggered`-responsen fra tidligere test | Eier | Middels | Se Cloudflare-deployhistorikk for 14.12 |
| 5 | Første produksjonspublisering og tilbakeføring | Eier + Lovable | Høy | Etter punkt 1–3 |
| 6 | Ekte invitasjon og MFA for matansvarlig | Eier | Middels | Etter punkt 5 |

**Konklusjon:** Løsningen er teknisk ferdig implementert i utkastet og avventer bare ekstern konfigurasjon (punkt 1–3) og produksjonsgodkjenning. Anbefaling uendret: **CONDITIONAL GO**.

---

## I. Avsluttende verifisering før produksjonssetting (14.12.2026)

Alt under er kjørt i utkastets egen backend. Ingen deploy-hook er kalt, og ingenting er publisert til bjorli.no. Publiseringen ble startet direkte med `request_food_publish`, ikke gjennom `trigger-site-rebuild`.

### I1. Byggekilde med bilder og PDF – BESTÅTT

| Steg | Resultat |
|---|---|
| Lastet opp nytt bilde, erstatningsbilde for Heiskroa og ny meny-PDF (`food-media`, testfiler merket «testdata») | 3 filer registrert |
| Kladd lagret, publisering forespurt | kandidat `0a8948a7-…`, jobb `68683685-…` |
| Bygg med `CF_PAGES=1`, `FOOD_BUILD_FROM_DATABASE=1`, `food-build-source` og **tom** service-nøkkel | BESTÅTT – kandidaten ble kontrollert i 12 dokumenter |
| Filene i generert nettsted (`dist/generated/food/revisions/0a8948a7-…/`) | 2 PNG + 1 PDF, SHA-256 og størrelse kontrollert, HTTP 200 fra simulert Cloudflare |
| PDF-lenke i første HTML på alle seks mat-sider (no, en, de, nl, da, sv) | BESTÅTT – 6/6 |
| `food-deploy-verify` mot simulert Cloudflare | `published`, `checked: 12` |
| Tilbakeføring til `ce257975-…` → ny revisjon `f0ad651e-…`, samme byggekilde | BESTÅTT – Heiskroa tilbake på `builtin:heiskroa`, ingen PDF på Heiskroa, ingen referanser til testfilene i HTML eller JavaScript, `checked: 12` |

Testfilene fra den lokale byggemappen er fjernet og er ikke med i koden.

### I2. Ingen stille tilbakefall til gammelt innhold – BESTÅTT

Ny regel i `scripts/lib/foodBuild.ts`: På Cloudflare (`CF_PAGES=1`) nekter bygget å bruke den innsjekkede matfilen. Unntaket er når `FOOD_ALLOW_GIT_SNAPSHOT=1` er satt bevisst. Når et bygg feiler, beholder Cloudflare det forrige nettstedet.

| Situasjon | Resultat |
|---|---|
| Ingen matvariabler | Stopper: `food_build_requires_database_on_cloudflare` |
| Ugyldig token | Stopper: HTTP 401 fra byggekilden |
| Byggekilden svarer ikke | Stopper: `fetch failed` |
| Databasemodus uten token og uten nøkkel | Stopper: `food_build_backend_not_configured` (enhetstest) |
| Forrige `dist` etter fire feil | Uendret |

Konsekvens: Den innsjekkede filen kan bare brukes lokalt, eller hvis noen eksplisitt slår på unntaket. Hvis Accept draft skjer før Cloudflare-variablene er satt, vil Cloudflare-bygg feile og bjorli.no blir stående som før. Det gjelder også bygg som arrangementer starter, helt til variablene er på plass.

### I3. Skjulte bilder i nettleseren – BESTÅTT

Pizzabildet hos Fjellkafe og Heiskroa-bildet ble skjult i en midlertidig matfil, som ble tilbakestilt etterpå. Siden ble kontrollert ved 1280 px og 390 px. Gjestebildet tar nå pizzabildets plass og størrelse i stedet for å stå forskjøvet alene. Heiskroa-teksten bruker hele bredden. Det var 0 ødelagte bilder, ingen horisontal rulling og ingen konsollfeil. Skjermbildene ligger i Filer: `matredaktor-skjult-pizza-desktop.png` og `matredaktor-skjult-pizza-mobil.png`.

### I4. Produksjonskonfigurasjon

| Plattform | Variabel | Verdi | Kryptert | Miljø | Når | Avhenger av |
|---|---|---|---|---|---|---|
| Cloudflare Pages | `FOOD_BUILD_FROM_DATABASE` | `1` | Nei | Production (og Preview hvis forhåndsvisninger skal bygges) | Før eller rett etter Accept draft | – |
| Cloudflare Pages | `FOOD_BUILD_SOURCE_URL` | `https://bbcondnkfxkylfmlektf.supabase.co/functions/v1/food-build-source` | Nei | Samme | Etter Accept draft (funksjonen finnes først da) | Accept draft |
| Cloudflare Pages | `FOOD_BUILD_TOKEN` | Hemmelig, samme som under | **Ja (Encrypt)** | Samme | Sammen med raden over | Token generert |
| Lovable Cloud | `FOOD_BUILD_TOKEN` | Hemmelig, minst 32 tegn. Generer med `openssl rand -hex 32` på egen maskin, eller be Lovable generere den som hemmelighet | Ja (hemmelighet) | Produksjonsbackend | Etter Accept draft | – |
| Lovable Cloud | `FOOD_PUBLIC_SITE_URL` | `https://bjorli.no/` | Ja (hemmelighet, men ikke sensitiv) | Produksjonsbackend | Etter Accept draft | At bjorli.no peker på Cloudflare-prosjektet |

Tokenet limes inn direkte i Cloudflare og Lovable Cloud. Det skal aldri sendes i chat eller e-post, og det skal aldri ha `VITE_`-prefiks. `FOOD_ALLOW_GIT_SNAPSHOT` skal **ikke** settes.

Cloudflare Pages-bygget: kommando `bun run build`, byggmappe `dist`, `NODE_VERSION=20` (prosjektets `.nvmrc`). Bun må være tilgjengelig i byggmiljøet, siden byggeskriptet starter trinnene med `bunx`. Dagens innstillinger i `bjorli-staging` kan ikke leses herfra og må sammenlignes.

### I5. Førstegangsaktivering

Migrering `0009_food_initial_revision` oppretter revisjon `10000000-0000-4000-8000-000000000001` i produksjonsdatabasen ved Accept draft og setter den som aktiv. Dagens matinnhold kommer fra koden og er kontrollert identisk med den innsjekkede matfilen. Migreringene 0007–0013 inneholder ingen testbrukere, e-postadresser, testpriser, teståpningstider eller ordene «testdata» og «syntetisk». Testbrukerne finnes bare i utkastets egne eksempeldata, som aldri følger med. Revisjonene, kladdene og testfilene fra denne runden finnes bare i utkastets database og forsvinner med utkastet.

### I6. Den uventede byggejobben

Grunnlaget: Kl. **12:45:56 UTC (13:45:56 norsk tid) 14.12.2026** sendte jeg et testkall fra utkastet til `trigger-site-rebuild` med årsak `food_publish`. Funksjonen svarte `200 {"status":"triggered"}`, og `site_rebuild_state` registrerte `last_triggered_at = 2026-12-14 12:45:56 UTC`, `last_status = triggered`. Koden returnerer `triggered` bare når en `CLOUDFLARE_DEPLOY_HOOK_URL` som starter med `https://api.cloudflare.com/` svarte OK. Byggekroken var altså tilgjengelig i utkastet, og et Cloudflare-bygg ble sannsynligvis startet. Bygget kjørte i så fall koden fra `main`, uten matredaktøren. Se etter en deploy rundt 13:46 norsk tid i Cloudflare. Etter dette har ingen test kalt `trigger-site-rebuild`.

### I7. Produksjonsprosedyre

1. **Eier, Cloudflare:** Les `bjorli-staging` uten å endre noe: automatisk publisering, produksjonsgren, byggkommando og mappe, variabler, deploy-hooks, deploy ca. 13:46 14.12.
2. **Eier, Cloudflare:** Legg inn `FOOD_BUILD_FROM_DATABASE=1`. Uten de to andre variablene vil Cloudflare-bygg nå feile, og nettstedet blir stående som før.
3. **Eier, Lovable:** Accept draft. Migreringer 0007–0013 og funksjonene distribueres, og første revisjon blir aktiv.
4. **Lovable (hovedchat), Lovable Cloud:** Sett `FOOD_BUILD_TOKEN` og `FOOD_PUBLIC_SITE_URL`. Fjern en eventuell feil delt `FOOD_PUBLIC_SITE_URL`.
5. **Eier, Cloudflare:** Legg inn `FOOD_BUILD_SOURCE_URL` og `FOOD_BUILD_TOKEN` (kryptert), og start et nytt bygg manuelt.
6. **Eier:** Kontroller i Vis kilde at alle 12 mat- og åpningstidssider har `data-food-revision="10000000-0000-4000-8000-000000000001"`.
7. **Lovable (hovedchat):** Gi rollen `food_editor` til eier for en kontrollert publisering. Eieren registrerer MFA selv.
8. **Eier:** Gjør én godkjent synlig endring, publiser og vent på «Publisert». Tilbakefør deretter og kontroller igjen.
9. **Eier:** Inviter mat- og drikkeansvarlig.
10. **Ved feil:** Bruk «Gjenopprett forrige versjon» for innhold og Cloudflare Rollback for koden. Tabellene kan bli stående.

**Status:** Teknisk ferdig og verifisert i utkastet. Det som gjenstår, er punkt 1–2 og 4–10. Anbefaling: **CONDITIONAL GO**.

## J. Kontroll mot verifiserte Cloudflare-innstillinger (14.12.2026)

Eiers kontroll: `main`, autopublisering på, `npm run build`, `dist`, Node 20.20.0, Bun 1.4.4, hook `bjorli-content-rebuild` → `main`, ingen FOOD_BUILD-variabler. Det uventede bygget (13.47.10, commit `ee06219`) var samme kode som forrige produksjonsbygg.

| # | Kontroll | Status |
|---|---|---|
| J1 | `npm run build`, Node v20.20.0, `CF_PAGES=1`, uten service-nøkkel og uten hook-variabel, mot utkastets isolerte byggekilde | BESTÅTT (exit 0, revisjon `f0ad651e-…` i mat-sidene, `dist/404.html`, `src/generated` urørt) |
| J1b | Samme uten FOOD-variabler | BESTÅTT (stopper: `food_build_requires_database_on_cloudflare`, tom `dist`) |
| J1c | Samme med feil token | BESTÅTT (stopper: `food_build_source_failed`) |
| J2 | Beholde `npm run build` | Ja – `package.json` sin `build` kjører `scripts/build-site.ts`; ingen endring i Cloudflare trengs |
| J3 | Sette de tre variablene i Cloudflare før Accept draft | Trygt – dagens `main` leser ingen `FOOD_*`-variabler (kontrollert med `git grep` på `origin/main`) |
| J4 | `FOOD_BUILD_TOKEN` og `FOOD_PUBLIC_SITE_URL` i Lovable Cloud før Accept draft | Token: ja, men nye hemmeligheter gjelder straks for hele prosjektet og alle utkast; ingen eksisterende funksjon bruker den før koden er godtatt |
| J5 | Feil delt `FOOD_PUBLIC_SITE_URL` | FINNES FORTSATT og peker på en lokal adresse. Kan bare endres/slettes fra hovedchatten (ikke fra et utkast) |
| J6 | Hindre at utkast/tester treffer produksjonens hook | Se under |
| Ekte Cloudflare-publisering | IKKE KJØRT |

**J6.** Hemmeligheter (inkl. `CLOUDFLARE_DEPLOY_HOOK_URL`) er felles for prosjektet og alle utkast, så et utkasts backend-funksjon kan nå den ekte hooken – det var slik 13.45.56-kallet skjedde. Tiltak: (1) Publiser i editoren er sperret på forhåndsvisningsverter (commit `61d1311`); (2) byggeskriptene kaller aldri hooken; (3) arbeidsregel: ingen test kaller `trigger-site-rebuild` i utkast; (4) anbefalt: sett autopublisering/hook på pause i Cloudflare under aktiveringen, og vurder en egen staging-hook senere.

**Oppdatert rekkefølge (erstatter I7 der de motsier hverandre):** 1) Hovedchat: slett/rett `FOOD_PUBLIC_SITE_URL` til `https://bjorli.no/`, legg til `FOOD_BUILD_TOKEN`. 2) Cloudflare: legg inn de tre variablene (samme token) – trygt før aksept. 3) Pause autopublisering og koordiner arrangementspublisering. 4) Accept draft (migreringer 0007–0013 kjøres). 5) Kontroller at `food-build-source` svarer 200 med token og aktiv revisjon. 6) Kjør ett produksjonsbygg manuelt i Cloudflare, kontroller 12 mat-sider. 7) Slå på autopublisering igjen og test én arrangementspublisering. 8) Opprett personlig matredaktørkonto. Beholder `npm run build`.
