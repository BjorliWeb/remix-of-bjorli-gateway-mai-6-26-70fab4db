Min vurdering: Planen er god, men jeg ville godkjent den med noen presiseringer før implementering.

Spesielt viktig er hvordan Lovable håndterer den delte produksjonsdatabasen, eksisterende MFA, publiseringsmekanismen og risikoen for at gammelt, hardkodet innhold kommer tilbake ved en feil.

Jeg ville svart Lovable følgende:

⸻

Godkjent plan med obligatoriske presiseringer – iverksett

Jeg godkjenner planen for fase 1–8 og gir deg tillatelse til å opprette det isolerte utkastet, implementere løsningen og gjennomføre testene.

Alle krav fra mitt opprinnelige oppdrag gjelder fortsatt. Følgende presiseringer er bindende og skal innarbeides i implementeringen.

1. Verifiser faktisk isolasjon før implementering

Det er positivt at du har identifisert at hovedprosjektet deler backend mellom forhåndsvisning og produksjon.

Opprett det separate utkastet som foreslått.

Før første databaseendring skal du verifisere og dokumentere at utkastet har:

* Separat database og prosjektidentifikator.
* Separat autentisering og brukerregister.
* Separat Storage og egne lagringsregler.
* Separate backend-funksjoner.
* Isolerte miljøvariabler og hemmeligheter.
* Separat utviklingsgren uten automatisk produksjonssetting.
* Ingen aktiv kobling til produksjonens deploy-hook.
* Ingen automatiseringer som sender e-post eller påvirker produksjon.

Kontroller også at eventuelle kopierte miljøvariabler ikke peker mot produksjonstjenester.

Ikke legg til grunn at isolasjonen er tilstrekkelig bare fordi utkastlisten oppgir egen database.

Dersom isolasjonen ikke kan bekreftes, skal du stoppe før første handling som kan påvirke produksjon. Fortsett med de delene som trygt kan gjennomføres isolert.

2. Kontroller eksisterende is_editor før rollen utvides

Forslaget om is_editor('food_editor') må kvalitetssikres spesielt grundig.

Kartlegg alle eksisterende steder hvor is_editor, user_roles og tilsvarende rollefunksjoner benyttes, inkludert databasepolicyer, serverfunksjoner, lagringsregler og frontend.

Matredaktøren skal ikke automatisk bli betraktet som en generell redaktør gjennom eksisterende hjelpefunksjoner.

Dersom utvidelse av is_editor medfører risiko for indirekte tilgang til Innsendinger, arrangementer eller andre administrative funksjoner, skal du opprette en separat, avgrenset autorisasjonsfunksjon for matområdet, eksempelvis can_manage_food().

Behold eksisterende MFA-krav.

Test også at:

* En bruker uten fullført MFA ikke får tilgang til beskyttet matinnhold.
* En matredaktør ikke kan omgå MFA gjennom direkte API-kall.
* En fjernet matredaktørrolle mister tilgang også ved en eksisterende innlogget sesjon.
* Moderatorer ikke automatisk får nye rettigheter.
* Administratorer beholder eksisterende rettigheter.

3. Én autoritativ kilde til matinnhold

Jeg godkjenner forslaget om food_venues, food_revisions, food_drafts og food_publish_state, forutsatt at datamodellen ikke skaper flere konkurrerende sannhetskilder.

Presiser følgende i implementeringen:

* Kladden er redigerbar.
* Publiserte innholdsrevisjoner er uforanderlige.
* Aktiv publisert revisjon identifiseres entydig.
* Publiseringsstatus og tekniske jobbopplysninger kan oppdateres uten at selve revisjonsinnholdet endres.
* React og prerenderingen bruker samme revisjonsidentifikator og samme innholdsuttrekk.
* Åpningstider og priser vedlikeholdes kun ett sted.

En publisering av ett serveringssted skal ikke overskrive upubliserte endringer ved andre serveringssteder eller publisere andres kladder utilsiktet.

Test dette med to samtidige redigeringsøkter.

4. Korriger håndteringen av manglende innholdsuttrekk

Jeg ønsker en tydelig presisering av følgende formulering i planen:

Uten uttrekk faller bygget tilbake til gjeldende innhold i koden og stopper.

Hardkodet innhold skal kun benyttes som grunnlag for førstegangsimport og kontrollert etablering av første revisjon.

Etter at løsningen er etablert, skal manglende eller ugyldig innholdsuttrekk føre til at den aktuelle byggejobben avbrytes.

Da skal:

* Siste fungerende publiserte versjon forbli aktiv.
* Ingen utdaterte hardkodede priser eller åpningstider gjeninnføres.
* Ingen tomme sider publiseres.
* Redaktøren få en forståelig feilmelding.
* Kladden beholdes.
* Publiseringen kunne forsøkes på nytt.

Det skal være umulig at en senere, ordinær publisering av andre endringer på Bjorli.no utilsiktet tilbakestiller matinnholdet til den opprinnelige hardkodede versjonen.

Dette skal inngå som en egen test.

5. Publisering må bygge riktig revisjon

Sørg for at byggejobben eksplisitt bygger den aktuelle kandidatrevisjonen.

Den skal ikke ukritisk hente den sist aktive publiserte revisjonen, ettersom dette kan føre til at gammel informasjon bygges på nytt.

Publiseringsflyten skal sikre at:

1. Kandidatrevisjonen opprettes og valideres.
2. Byggejobben mottar riktig revisjonsidentifikator.
3. Alle seks språk bygges fra denne revisjonen.
4. Generert HTML og React-data kontrolleres.
5. Revisjonen aktiveres først når resultatet er bekreftet.
6. Forrige fungerende versjon beholdes ved feil.

Verifiser også hvordan publisering av matinnhold vil kunne fungere sammen med dagens trigger-site-rebuild og site_rebuild_state ved en eventuell fremtidig produksjonssetting.

Unngå konkurrerende byggejobber som kan overskrive hverandres resultater.

Ikke endre eksisterende produksjonsmekanisme nå.

6. Demonstrer at publisering fungerer uten kodeendringer

Dette er et avgjørende forretningskrav.

Etter at funksjonaliteten er ferdig utviklet, skal matredaktøren kunne endre innhold uten at det krever:

* Nye GitHub-commits.
* Endringer i kildekode.
* Tilgang til Lovable.
* Tilgang til Cloudflare.
* Manuell bistand fra meg.
* Manuell oversettelse av priser eller åpningstider.

Demonstrer dette med minst to etterfølgende innholdspubliseringer i det isolerte testmiljøet uten mellomliggende kodeendringer.

Begge publiseringene skal generere hver sin samlede byggejobb for alle seks språk.

7. Åpningstider skal være korrekte også frem i tid

I tillegg til testene i opprinnelig oppdrag skal du kontrollere:

* Flere påfølgende datounntak.
* Et enkeltstående unntak innenfor et periodeunntak.
* Stengt hele dagen.
* Åpningstid over midnatt etterfulgt av en stengt dag.
* Årsskifte 31. desember til 1. januar.
* Overgang mellom sommer- og vintertid.
* Automatisk tilbakegang til ordinær ukeplan.
* Sammenfallende eller motstridende intervaller.

Kontroller spesielt hvordan datobasert informasjon håndteres på statisk forhåndsrendrede sider.

Et fremtidig datounntak skal ikke kreve at matredaktøren manuelt publiserer på nytt når datoen inntreffer eller utløper.

Skill mellom publiserte åpningstidsdata og dynamisk beregning av «åpent nå».

Dokumenter hvordan den forhåndsrendrede HTML-en holdes korrekt over tid uten unødvendige byggejobber.

8. Bilder, PDF og tilgang til historikk

Jeg godkjenner separat lagring for matinnhold.

Sørg for at:

* Kladdefiler er private.
* Publiserte filer har stabile, versjonerte referanser.
* En ny PDF ikke overskriver en tidligere publisert PDF.
* Tilbakeføring gjenoppretter riktig bilde og PDF.
* En fil ikke kan slettes dersom den fortsatt er nødvendig for publisert innhold eller en revisjon som skal kunne gjenopprettes.
* Matredaktøren ikke kan administrere bilder eller dokumenter utenfor matområdet.

Ikke baser tilgangskontrollen utelukkende på filnavn eller mappeplassering.

9. Brukervennlighet og visuell kvalitet

Den som skal bruke løsningen, er mat- og drikkeansvarlig ved skisenteret og skal kunne administrere innholdet under en travel arbeidsdag, også fra mobil.

Prioriter derfor disse tre handlingene i grensesnittet:

1. Endre åpningstid.
2. Endre meny eller pris.
3. Erstatte meny-PDF.

Disse handlingene skal være umiddelbart forståelige og kreve færrest mulig steg.

Jeg godkjenner de foreslåtte sju fanene, men vurder om datamengden tilsier at noen kan grupperes eller gjøres mindre fremtredende.

Unngå et unødvendig komplisert administrasjonsgrensesnitt.

Vis gjerne tydelige hurtighandlinger direkte på hvert serveringssted.

Eksempel:

* Rediger åpningstider
* Rediger meny
* Oppdater meny-PDF
* Forhåndsvis

Bruk norsk i hele redaktørgrensesnittet og behold dagens visuelle identitet.

10. Testresultater og dokumentasjon

Alle testene A–L fra opprinnelig oppdrag skal gjennomføres så langt det isolerte miljøet tillater.

Suppler med testene i disse presiseringene.

Jeg forventer særlig dokumentasjon på:

* Faktisk isolasjon fra produksjon.
* Faktisk innlogging med Matredaktør og MFA.
* Reell avvisning fra database og backend.
* At eksisterende moderator fortsatt kan bruke Innsendinger.
* Endret romjulsåpningstid over midnatt.
* Endret menypris.
* Samme publiserte revisjon på alle seks språk.
* HTML før JavaScript kjører.
* Én byggejobb per publisering.
* To etterfølgende publiseringer uten kodeendringer.
* Mislykket publisering uten tap av fungerende innhold.
* Tilbakeføring av priser, åpningstider, bilder og PDF.
* Mobilvisning på iPhone.

Bruk kun statusene BESTÅTT, FEILET og IKKE KJØRT.

Ekte Cloudflare-publisering skal stå som IKKE KJØRT.

Ikke marker en test som bestått dersom du kun har kontrollert kildekoden eller simulert en ekstern tjeneste.

11. Endelig leveranse og stoppunkt

Lever:

* Klikkbar forhåndsvisningslenke.
* Sikker fremgangsmåte for hvordan jeg kan teste matredaktørrollen.
* Faktiske skjermbilder.
* Kort endringsoversikt.
* Fullstendig testmatrise.
* Oversikt over eventuelle feil og begrensninger.
* Teknisk plan for eventuell senere produksjonssetting.
* Oversikt over eventuelle nye driftskostnader.
* Tilbakeføringsplan.
* Bekreftelse på hva som er kontrollert vedrørende produksjonsmiljøet.

Du har nå min godkjenning til å opprette utkastet og gjennomføre hele implementeringen og testingen innenfor disse rammene.

Du trenger ikke komme tilbake med en ny plan eller be om ytterligere godkjenning for ordinære implementeringsvalg innenfor det isolerte utkastet.

Fortsett til løsningen er implementert, testet og tilgjengelig for min gjennomgang.

Godkjenningen omfatter utelukkende det isolerte utkastet. Ingen produksjonssetting, merge til main, endringer i produksjonsdatabasen, aktivering av produksjonens deploy-hook eller ekte brukerinvitajon er godkjent.