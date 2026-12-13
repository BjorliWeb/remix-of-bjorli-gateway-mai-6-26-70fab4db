Bygg og test en avgrenset matredaktør for Bjorli.no

1. Oppdrag og mål

Bygg en komplett, brukervennlig og sikker redaktørfunksjon for mat- og drikkeansvarlig på Bjorli.no, med rollen Matredaktør.

Matredaktøren skal kunne administrere og publisere innhold knyttet til serveringsstedene på Bjorli uten teknisk kompetanse, tilgang til GitHub eller bistand fra meg.

Gjenbruk eksisterende autentisering, innloggingsside, redaktørgrensesnitt, designsystem og teknisk arkitektur så langt det er forsvarlig.

Løsningen skal oppleves som en naturlig utvidelse av dagens redaktørverktøy.

Oppdraget omfatter analyse, implementering og testing i en isolert forhåndsvisning. Det omfatter ingen produksjonssetting.

⸻

2. Prosjekt og absolutte avgrensninger

Arbeid i følgende eksisterende prosjekt.

Ressurs	Verdi
Lovable-prosjekt	d741a75f-6c60-4d49-8c6e-bb89cb31ede0
GitHub-repository	BjorliWeb/remix-of-bjorli-gateway-mai-6-26-70fab4db
Produksjonsdomene	https://bjorli.no/
Cloudflare Pages	bjorli-staging
Eksisterende innlogging	/admin/login/
Språk	nb, en, de, nl, da, sv

VIKTIG: Cloudflare Pages-prosjektet bjorli-staging betjener bjorli.no i produksjon. Prosjektnavnet betyr ikke at det er et isolert testmiljø.

Følgende er ikke tillatt i dette oppdraget.

* Publisering til bjorli.no.
* Merge eller direkte commit til main.
* Utløsning av produksjonens deploy-hook.
* Endringer i produksjonsdatabasen, inkludert tabeller, data, funksjoner, triggere og RLS-regler.
* Endringer i produksjonens autentisering, brukerkontoer eller roller.
* Endringer i produksjonens bildelagring eller lagringsregler.
* Opprettelse eller utsending av ekte brukerinvitajoner.
* Endringer i produksjonens DNS, Cloudflare-konfigurasjon eller hemmeligheter.
* Migrering bort fra Lovable eller utskifting av eksisterende backend.
* Innføring av et nytt eksternt CMS.
* Endringer i eksisterende arrangementsflyt.
* Endringer i offentlig design, URL-struktur, canonical eller hreflang.

Bruk en separat utviklingsgren, eksempelvis feature/food-editor, dersom prosjektets synkroniseringsoppsett støtter dette uten produksjonspåvirkning.

Verifiser før du skriver kode at Lovable-synkronisering, GitHub Actions, Cloudflare Pages og eventuelle automatiske deploy-mekanismer ikke kan utløse en produksjonssetting.

Ikke anta at en Lovable Preview automatisk innebærer en isolert database eller isolerte backend-tjenester.

⸻

3. Fase 1 – Kartlegg dagens løsning før du endrer kode

Gjennomfør først en lesende kartlegging av det faktiske prosjektet og repositoryet.

Ikke baser implementeringen på antakelser om hvordan systemet er bygget.

3.1 Autentisering og tilgangsstyring

Finn og dokumenter kort:

* Hvordan /admin/login/ fungerer.
* Hvilken autentiseringstjeneste som brukes.
* Hvordan sesjoner og innloggede brukere håndteres.
* Hvor eksisterende roller er definert og lagret.
* Hvordan administratorer og redaktører får tilgang.
* Hvordan rutebeskyttelse og omdirigering fungerer.
* Hvordan tilgang kontrolleres i backend, database, API-er, RPC-funksjoner, Edge Functions og bildelagring der dette finnes.
* Hvordan eksisterende invitasjon og fjerning av tilgang fungerer.

3.2 Redaktørgrensesnitt og arrangementer

Kartlegg:

* Eksisterende admin- og redaktørruter.
* Menystruktur, komponenter og skjemaer.
* Dagens funksjon for Innsendinger.
* Tilgang til arrangementsdata og innsenderopplysninger.
* Eksisterende redigering, oversettelse, forhåndsvisning og publisering av arrangementer.
* Hvilke komponenter som kan gjenbrukes uten å påvirke eksisterende funksjonalitet.

3.3 Mat og drikke

Undersøk alle steder der mat- og drikkeinnhold er definert, gjengitt eller gjenbrukt.

Kontroller spesielt:

* FoodDrink.tsx.
* Prerenderingsskript og generering av statisk HTML.
* Eksisterende oversettelsesfiler.
* Åpningstider-siden.
* Eventuelle serveringsopplysninger på forsiden og andre sider.
* Menyer, priser, bilder, PDF-er og eksterne lenker.
* Eventuelle strukturerte data og metadata som inneholder serveringsopplysninger.

Kartlegg dagens faktiske serveringssteder og innhold. Kontroller spesielt:

* Fjellkafé.
* Loftet.
* Heiskroa.
* Fjellbua.

Bevar informasjon om Heiskroas funksjon som varmestue dersom dette finnes i dagens innhold.

Bruk gjeldende innhold i prosjektet som utgangspunkt. Ikke dikt opp priser, åpningstider, menyer, allergener eller oversettelser.

3.4 Bygg og publisering

Kartlegg hele kjeden fra innholdsendring til offentlig tilgjengelig HTML.

Undersøk:

* Lovable og GitHub-synkronisering.
* Byggkommandoer og prerendering.
* Cloudflare Pages.
* Eventuelle deploy-hooks og automatiske arbeidsflyter.
* Hvordan alle seks språk bygges.
* Hvordan React og statisk HTML holdes konsistente.
* Hvordan caching håndteres.
* Hvordan en mislykket publisering kan håndteres uten at fungerende innhold går tapt.

Oppgi konkrete filnavn, funksjoner, tabeller og ruter som er relevante for løsningen.

3.5 Bekreft isolasjon

Før implementering skal du kontrollere at følgende kan gjennomføres isolert:

* Kodeendringer.
* Databaseendringer og migreringstester.
* Autentisering med testbrukere.
* Bildelagring og PDF-opplasting.
* Publiseringsjobber.
* Prerendering.
* Forhåndsvisning av alle seks språk.

Bruk syntetiske testdata og isolerte testkontoer.

Dersom full isolasjon mangler, skal du gjennomføre de delene som trygt kan utføres isolert, og oppgi nøyaktig hva som mangler for resten.

Ikke koble en forhåndsvisning til skrivbare produksjonstjenester for å komme videre.

Når kartleggingen er ferdig og isolasjonen er bekreftet, fortsetter du direkte med implementeringen. Du trenger ikke en ny godkjenning for arbeid som ligger innenfor dette oppdraget.

⸻

4. Fase 2 – Opprett rollen Matredaktør

Opprett en egen rolle med visningsnavnet Matredaktør og et teknisk rollenavn som følger prosjektets eksisterende navnekonvensjoner, eksempelvis food_editor.

Rollen skal være selvstendig og avgrenset.

Ikke tildel brukeren en eksisterende administrator-, moderator- eller generell redaktørrolle.

4.1 Innlogging

Matredaktøren skal:

1. Åpne /admin/login/.
2. Logge inn med sin personlige konto.
3. Autentiseres gjennom dagens eksisterende løsning.
4. Sendes direkte til administrasjon av Mat og drikke.
5. Kun se funksjoner hun har tilgang til.

Bruk eksempelvis /admin/mat-og-drikke/ dersom dette passer med dagens rutemønster.

En bruker som utelukkende har rollen Matredaktør, skal aldri sendes via et administrasjonsdashboard med uvedkommende informasjon.

Eksisterende administratorer og redaktører skal beholde dagens innloggingsflyt, standardlandingsside og rettigheter.

Håndter brukere med flere roller eksplisitt slik at eksisterende rettigheter og navigasjon bevares.

4.2 Tilgangsmatrise

Implementer følgende avgrensning.

Funksjon	Matredaktør
Se og redigere serveringssteder	Ja
Redigere navn og beskrivelser	Ja
Redigere serveringsstedenes åpningstider	Ja
Registrere datounntak og stengte dager	Ja
Redigere menyer og priser	Ja
Administrere matrelaterte bilder	Ja
Administrere meny-PDF-er	Ja
Redigere matrelaterte oversettelser	Ja
Lagre og åpne matkladder	Ja
Forhåndsvise matinnhold	Ja
Publisere matinnhold	Ja
Se matrevisjoner og gjenopprette tidligere versjon	Ja
Se arrangementsinnsendinger	Nei
Se innsenderdata og personopplysninger	Nei
Administrere arrangementer	Nei
Administrere brukere og roller	Nei
Endre navigasjon	Nei
Endre design eller globale innstillinger	Nei
Endre heistider og driftsinformasjon	Nei
Redigere andre sider	Nei
Administrere andre deler av mediebiblioteket	Nei
Tilgang til GitHub, Lovable eller Cloudflare	Nei

Bevar eksisterende administratorrettigheter. Ikke utvid andre redaktørers rettigheter automatisk.

⸻

5. Sikkerhet og tilgangskontroll

Tilgangsstyringen skal være reell og håndheves gjennom hele systemet.

Det er utilstrekkelig å skjule menyvalg eller beskytte React-ruter alene.

Implementer nødvendige kontroller i:

* Frontend og rutebeskyttelse.
* Backend og serverfunksjoner.
* Databasens tilgangsregler, inkludert RLS dersom dette brukes.
* API-er og RPC-funksjoner.
* Bildelagring og dokumentlagring.
* Kladd- og revisjonshåndtering.
* Forhåndsvisning.
* Publisering og tilbakeføring.

Følg prinsippet om minste nødvendige tilgang.

Sørg spesielt for at:

* Rollen kontrolleres mot en autoritativ, serverkontrollert kilde.
* Brukeren ikke selv kan endre rollen sin.
* Tilgang ikke avgjøres av manipulerbare verdier i nettleseren.
* Matredaktøren ikke mottar arrangementsdata eller innsenderdata i nettverksresponser.
* Direkte åpning av beskyttede URL-er avvises.
* Matredaktøren kun kan endre data innenfor matområdet.
* Publiseringsfunksjonen kun kan publisere godkjente typer matinnhold.
* Matredaktøren ikke får tilgang til generelle deploy-funksjoner eller deploy-hemmeligheter.
* Service role-nøkler, API-hemmeligheter og deploy-hooks aldri eksponeres i klientkode.
* Uautentiserte besøkende kun kan lese offentlig publisert innhold.
* Kladder og upubliserte filer ikke blir offentlig tilgjengelige.
* Tilgang som fjernes, håndheves på etterfølgende beskyttede forespørsler, også ved eksisterende sesjon.

Kontroller eksisterende brede tilgangsregler før du legger til nye regler. En ny begrenset regel gir ikke nødvendigvis reell avgrensning dersom en eksisterende regel allerede gir bred tilgang.

Ikke svekk eksisterende sikkerhetsregler for å få løsningen til å fungere.

⸻

6. Personlig konto og administrasjon av tilgang

Gjenbruk dagens sikre kontoflyt.

En autorisert administrator skal kunne:

1. Invitere én navngitt person med personlig e-postadresse.
2. Tildele rollen Matredaktør.
3. Se at brukeren har riktig tilgang.
4. Fjerne matredaktørtilgangen ved behov.
5. Bevare eventuelle andre legitime roller ved fjerning.

Dersom dagens administrasjonsgrensesnitt allerede støtter rolleadministrasjon, utvid dette på en konsistent måte.

Ikke bygg et separat brukeradministrasjonssystem.

I forhåndsvisningen skal du bruke en isolert testkonto. Eventuell e-postflyt skal testes med simulert levering eller en lokal testinnboks.

Ikke:

* Opprett en produksjonskonto.
* Send en ekte invitasjon.
* Bruk en delt administratorkonto.
* Legg passord i kildekode, GitHub, logger, dokumentasjon eller testresultater.
* Hardkod en bestemt persons e-postadresse som tilgangskontroll.

⸻

7. Redaktørgrensesnitt og brukeropplevelse

Matredaktøren skal kunne bruke løsningen uten opplæring i tekniske systemer.

Gjenbruk dagens redaktørgrensesnitt, typografi, komponenter, farger, knapper, dialogvinduer og navigasjonsprinsipper.

Behold dagens offentlige design og sideoppsett.

Ikke redesign Bjorli.no som del av denne oppgaven.

7.1 Oversikt

Lag en enkel oversikt med overskriften Mat og drikke.

Vis eksisterende serveringssteder med relevant informasjon:

* Navn.
* Lite forhåndsvisningsbilde.
* Dagens åpningstid.
* Eventuelt kommende datounntak.
* Publiseringsstatus.
* Sist endret.
* Status for oversettelser.
* Tydelig knapp for «Rediger».

Vis en tydelig indikator dersom det finnes upubliserte endringer.

Unngå tekniske begreper om database, GitHub, API, bygg og deploy i det vanlige redaktørgrensesnittet.

7.2 Redigering av serveringssted

Organiser redigeringen i oversiktlige seksjoner eller faner:

1. Om serveringsstedet
2. Åpningstider
3. Meny og priser
4. Bilder og dokumenter
5. Språk og oversettelser
6. Forhåndsvisning og publisering
7. Versjonshistorikk

Bruk enkle skjemaer, forståelige feltnavn, korte hjelpetekster og konkrete feilmeldinger.

Redaktøren skal slippe å arbeide med HTML, Markdown, JSON eller kode.

7.3 Grunninformasjon

Støtt relevante eksisterende felt, inkludert:

* Navn.
* Kort beskrivelse.
* Utfyllende beskrivelse.
* Praktisk informasjon.
* Eventuell informasjon om beliggenhet.
* Eksisterende relevante kontaktopplysninger og lenker.
* Synlighet dersom dette allerede inngår naturlig i innholdsmodellen.

Tillat kun endringer som tilhører serveringsstedet.

Ikke gi redaktøren mulighet til å endre sidens layout, navigasjon, URL eller globale komponenter.

7.4 Mobil og tilgjengelighet

Redaktørgrensesnittet skal være enkelt å bruke både på PC og iPhone.

Kontroller spesielt:

* God lesbarhet.
* Store og tydelige trykkflater.
* Ingen utilsiktet horisontal rulling.
* Praktisk registrering av dato, klokkeslett og pris på mobil.
* Korrekt tastaturnavigasjon.
* Synlige fokusmarkeringer.
* Tilstrekkelig kontrast.
* Tilgjengelige feltetiketter og feilmeldinger.
* Statusindikatorer som ikke bare er avhengige av farger.
* Varsel før brukeren forlater en side med ulagrede endringer.

⸻

8. Åpningstider og datounntak

Bygg en strukturert løsning for serveringsstedenes åpningstider.

Redaktøren skal kunne registrere:

* Ordinære åpningstider per ukedag.
* Ulike åpningstider på forskjellige ukedager.
* Flere åpningstidsintervaller samme dag ved behov.
* Stengt hele dagen.
* Midlertidig stengt.
* Spesifikke datounntak.
* Unntak for en sammenhengende datoperiode.
* Åpningstid som går over midnatt.
* Eventuell kort merknad til et unntak.

Det skal være enkelt å registrere jul, romjul, nyttår, vinterferie, påske og andre avvik uten å måtte endre den ordinære ukeplanen.

8.1 Eksempel på datounntak

Redaktøren skal enkelt kunne registrere følgende testdata:

Dato	Åpningstid
24.12.2026	Stengt
25.12.2026	12.00–18.00
27.12.2026	18.00–02.00 neste dag
31.12.2026	18.00–01.00 neste dag

Dette er utelukkende testdata i forhåndsvisningen.

8.2 Regler og validering

Bruk tidssonen Europe/Oslo.

Sørg for at:

* Et spesifikt datounntak overstyrer ordinær ukeplan.
* Enkeltstående datounntak har tydelig prioritet foran periodeunntak.
* Ordinær ukeplan automatisk gjelder igjen etter utløpt unntak.
* Kryssing av midnatt registreres eksplisitt og forståelig.
* Åpningstider fra foregående kveld håndteres korrekt etter midnatt.
* Overlappende og motstridende intervaller oppdages.
* Ugyldige klokkeslett og datointervaller avvises.
* Redaktøren får en forståelig forklaring dersom registreringen er ugyldig.

La redaktøren forhåndsvise hvordan åpningstidene vil se ut på en valgt dato.

8.3 Felles kilde for åpningstider

Serveringsstedenes åpningstider skal komme fra én autoritativ datakilde.

Der samme serveringsinformasjon vises på både Mat og drikke og Åpningstider, skal begge sidene bruke samme publiserte data og samme regler.

En endring skal automatisk oppdateres begge steder på alle seks språk.

Heistider, kveldsåpning for skiheiser, Fnugg-data og øvrige driftsopplysninger skal forbli uendret og utenfor matredaktørens tilgang.

⸻

9. Meny og priser

Bevar dagens støtte for meny-PDF og eventuell eksisterende nettmeny.

Dersom menyinnhold i dag ligger direkte i kode, gjør relevante menypunkter redigerbare gjennom en strukturert innholdsmodell.

Redaktøren skal kunne:

* Opprette og redigere aktuelle menykategorier.
* Legge til menypunkter.
* Redigere navn og beskrivelser.
* Oppdatere priser.
* Endre rekkefølge.
* Midlertidig skjule et menypunkt.
* Registrere relevante allergenopplysninger der dette inngår i dagens meny.
* Laste opp og erstatte meny-PDF.
* Forhåndsvise menyen før publisering.

Tilpass funksjonaliteten til dagens offentlige presentasjon.

9.1 Priser

Priser skal lagres som strukturerte numeriske verdier med NOK som valuta.

Bruk korrekt håndtering av pengebeløp.

En pris skal bare registreres én gang og automatisk vises på alle seks språk.

Ikke opprett seks uavhengige prisfelt.

Ikke la oversettelser endre priser, valuta eller numeriske mengder.

9.2 PDF og allergener

Behandle meny-PDF som et separat publisert dokument.

* Ikke bruk AI, OCR eller automatisk tekstuttrekk til å hente priser eller allergener fra PDF.
* Ikke generer allergenopplysninger.
* Ikke la automatisk oversettelse legge til, fjerne eller endre allergenfakta.
* Bruk strukturerte allergenverdier og kontrollerte språkbetegnelser dersom allergener håndteres i nettmenyen.
* Bevar eksisterende bekreftede opplysninger.
* Vis en tydelig påminnelse dersom nettmeny og meny-PDF kan ha blitt inkonsistente etter en endring.

Ikke påstå at PDF-innhold automatisk samsvarer med nettmenyen når dette ikke er verifisert.

⸻

10. Bilder og dokumenter

Gjenbruk eksisterende mediehåndtering der dette er egnet og sikkert.

Matredaktøren skal kunne:

* Laste opp et bilde.
* Forhåndsvise bildet.
* Erstatte et eksisterende bilde.
* Registrere alternativ tekst.
* Administrere relevante bildebeskrivelser på forskjellige språk.
* Laste opp og erstatte en meny-PDF.
* Se hvilket dokument som er publisert.

Oppretthold eksisterende prinsipper for responsiv bildevisning og bildeoptimalisering.

Unngå uønsket beskjæring, forvrengning og tap av viktig bildeinnhold.

Implementer nødvendig validering av:

* Filtype.
* Reelt filinnhold.
* Filstørrelse.
* Filnavn.
* Lagringsplassering.
* Brukerens tilgang.

Matredaktøren skal kun ha skrivetilgang til matrelaterte filer.

Bilder og PDF-er som tilhører en tidligere publisert revisjon, skal ikke overskrives eller slettes på en måte som ødelegger tilbakeføring.

Bruk versjonerte eller unike filreferanser der det er nødvendig.

⸻

11. Språk og oversettelser

Løsningen skal støtte alle eksisterende språk på Bjorli.no.

Språk	Kode
Norsk bokmål	nb
Engelsk	en
Tysk	de
Nederlandsk	nl
Dansk	da
Svensk	sv

Skill tydelig mellom språkavhengige og språkuavhengige data.

11.1 Felles data for alle språk

Følgende skal normalt registreres én gang:

* Priser.
* Valuta.
* Datoer.
* Klokkeslett.
* Datounntak.
* Stengt-status.
* Menypunktenes identitet og rekkefølge.
* Synlighet.
* Strukturerte allergenfakta.
* Bilder og dokumentreferanser der de er felles.

Presenter datoer, klokkeslett og priser etter relevant språkformat, basert på samme underliggende verdi.

11.2 Språkavhengig innhold

Følgende skal kunne håndteres per språk der det er relevant:

* Navn.
* Beskrivelser.
* Menytekster.
* Praktisk informasjon.
* Merknader.
* Alternativ bildetekst.
* Språkspesifikke meny-PDF-er dersom slike finnes.

Bruk norsk som redaksjonelt utgangspunkt dersom dette samsvarer med dagens løsning.

11.3 Oversettelsesstatus

Vis en enkel språkoversikt med statuser som:

* Oppdatert.
* Trenger oversettelse.
* Trenger gjennomgang.
* Godkjent.
* Mangler oversettelse.

Når norsk fritekst endres:

1. Marker berørte oversettelser som utdaterte.
2. Behold siste godkjente oversettelse offentlig.
3. La redaktøren åpne, redigere og godkjenne oversettelsene.
4. Unngå å overskrive manuelt redigert tekst uten uttrykkelig handling.
5. Ikke blokker publisering av oppdaterte priser og åpningstider fordi en ny fritekstoversettelse mangler.

Dersom en oversettelse aldri har eksistert, bruk prosjektets etablerte språkfallback eller en tydelig definert og dokumentert løsning som ikke gir tomme eller ødelagte sider.

Dersom eksisterende prosjekt allerede har en sikker oversettelsesfunksjon, kan denne gjenbrukes til forslag for fritekst innenfor matområdet.

Automatisk generert tekst skal behandles som et forslag som kan redigeres og godkjennes.

Ikke innfør en ny ekstern AI-tjeneste eller nye kostnader uten separat godkjenning.

⸻

12. Datamodell og eksisterende innhold

Velg den enkleste robuste datamodellen som passer den eksisterende arkitekturen.

Unngå parallelle sannhetskilder og unødvendig kompleksitet.

Datamodellen må kunne representere:

* Serveringssteder med stabile identifikatorer.
* Språkavhengig innhold.
* Ordinære åpningstider.
* Datounntak.
* Menykategorier.
* Menypunkter.
* Priser.
* Allergenopplysninger.
* Bilder og PDF-referanser.
* Kladder.
* Publiserte revisjoner.
* Publiseringsstatus.
* Revisjonshistorikk.
* Hvem som har endret og publisert innholdet.
* Tidspunkt for endringer og publisering.

Gjenbruk eksisterende tabeller og mekanismer der det er hensiktsmessig. Ikke bland matinnhold inn i arrangementstabeller hvis dette skaper uklare tilgangsgrenser eller avhengigheter.

12.1 Dagens innhold som første revisjon

Hent ut eksisterende innhold fra prosjektet, inkludert FoodDrink.tsx, prerenderingen, oversettelsesfilene og øvrige relevante kilder.

Opprett en første referanserevisjon i det isolerte testmiljøet som gjenspeiler dagens offentlig viste innhold.

Kontroller at:

* Ingen serveringssteder forsvinner.
* Ingen eksisterende priser endres utilsiktet.
* Ingen åpningstider endres utilsiktet.
* Ingen beskrivelser eller oversettelser går tapt.
* Ingen bilder eller PDF-lenker blir ødelagt.
* Eksisterende avvik mellom React og prerendering identifiseres og dokumenteres.

Dersom dagens kilder inneholder motstridende fakta, skal du synliggjøre dette. Ikke velg en ny pris, åpningstid eller allergenopplysning på egen hånd.

Klargjør eventuelle fremtidige databasemigreringer som separate, gjennomgåbare migreringsfiler med dokumentert tilbakeføringsplan.

Kjør dem kun i et bekreftet isolert testmiljø.

⸻

13. Kladd, forhåndsvisning og publisering

Dette er en sentral del av oppdraget.

Matredaktøren skal kunne utføre hele arbeidsflyten selv, uten at jeg må godkjenne innholdet eller utføre manuelle handlinger i Lovable, GitHub eller Cloudflare.

13.1 Kladd

Implementer tydelige handlinger:

* «Lagre kladd»
* «Forhåndsvis»
* «Publiser»
* «Forkast endringer»

En kladd skal:

* Kunne lagres uten å påvirke offentlig innhold.
* Kunne åpnes igjen etter utlogging.
* Kunne redigeres flere ganger.
* Bevare tilhørende bilder, dokumenter og oversettelser.
* Være beskyttet mot uautorisert innsyn.
* Ikke bli offentlig tilgjengelig eller søkemotorindeksert.

Håndter samtidige endringer slik at en eldre redigeringsøkt ikke stille overskriver nyere arbeid.

13.2 Forhåndsvisning

Forhåndsvisningen skal bruke samme relevante komponenter og visuelle oppsett som den offentlige siden.

Redaktøren skal kunne:

* Se hvordan kladden vil fremstå for besøkende.
* Bytte mellom alle seks språk.
* Se mobil- og desktopvisning.
* Kontrollere serveringsstedets åpningstider.
* Velge en dato for å teste datounntak.
* Kontrollere hvordan endringer vises på Åpningstider-siden.
* Åpne relevante meny-PDF-er.

Vis tydelig at dette er en forhåndsvisning av upublisert innhold.

13.3 Publiseringsstatus

Bruk forståelige statuser:

Status	Betydning
Kladd	Endringene er lagret, men ikke publisert
Publisering pågår	Ny revisjon bygges og kontrolleres
Publisert	Ny revisjon er bekreftet tilgjengelig
Publisering feilet	Forrige fungerende revisjon gjelder fortsatt

Vis tidspunkt for siste vellykkede publisering.

Gi tydelige feilmeldinger og mulighet til å prøve igjen.

Ikke vis «Publisert» bare fordi en databaseoppdatering eller en byggeforespørsel er mottatt. Statusen skal bygge på bekreftet vellykket publisering i det aktuelle miljøet.

13.4 Bekreftelse

Før publisering skal redaktøren se en kort, forståelig oppsummering av hva som endres.

Eksempel:

* Heiskroa har fått ny åpningstid 27. desember.
* Prisen på ett menypunkt er endret.
* Endringene vil gjelde alle seks språk.
* To beskrivelser venter på oppdatert oversettelse.

Bruk en tydelig bekreftelsesknapp.

I dette oppdraget skal publiseringsknappen kun kunne publisere til det isolerte testmiljøet.

⸻

14. Teknisk publiseringsarkitektur, React og prerendering

Bjorli.no har i dag matinnhold definert både i React og i prerenderingen.

Dette skal løses slik at vi unngår fremtidige avvik.

14.1 Én publisert revisjon

Etabler én autoritativ publisert revisjon av matinnholdet.

React, prerenderingsskriptene og alle andre relevante visninger skal bruke den samme revisjonen.

Bruk en felles datamodell, felles validering og felles logikk for åpningstider og priser som fungerer både i bygget og i nettleseren.

Unngå separate manuelt vedlikeholdte innholdsdefinisjoner i:

* FoodDrink.tsx.
* Prerenderingsskript.
* Åpningstider-siden.
* Språkfiler for språkavhengige kopier av priser og åpningstider.

En egnet løsning kan være et versjonert, uforanderlig innholdsuttrekk per publisering som brukes av både React og prerenderingen.

Velg den konkrete løsningen etter gjennomgangen av eksisterende arkitektur.

Ikke innfør en klientbasert løsning der riktig matinnhold først blir synlig etter at JavaScript har kjørt.

14.2 Én byggejobb per publisering

Én publiseringshandling skal gi én samlet byggejobb for alle seks språk.

Den skal ikke opprette:

* Seks separate byggejobber.
* Én byggejobb per serveringssted.
* Én byggejobb per felt.
* Byggejobber ved lagring av kladd.
* Byggejobber ved forhåndsvisning.

Alle berørte sider og språk skal genereres fra samme revisjon i samme byggejobb.

Implementer beskyttelse mot:

* Dobbeltklikk på publiseringsknappen.
* Dupliserte publiseringsforespørsler.
* Gjentatte hendelser for samme revisjon.
* Samtidige publiseringer som fullføres i feil rekkefølge.
* At et eldre bygg erstatter en nyere publisert revisjon.

Noen minutters publiseringsforsinkelse er akseptabelt.

14.3 Sikker publiseringskjede

Publisering skal konseptuelt fungere slik:

1. Redaktøren lagrer en kladd.
2. Redaktøren forhåndsviser endringene.
3. Redaktøren velger «Publiser».
4. Backend kontrollerer identitet og rettigheter.
5. Innholdet valideres.
6. Det opprettes en stabil kandidat til ny revisjon.
7. Én samlet byggejobb startes.
8. Alle språk og relevante sider genereres fra samme revisjon.
9. Det genererte resultatet kontrolleres.
10. Ny versjon aktiveres samlet ved vellykket resultat.
11. Publiseringsstatus bekreftes.
12. Forrige fungerende revisjon beholdes for tilbakeføring.

Gjenbruk eksisterende publiseringsinfrastruktur der dette er sikkert og mulig.

En fremtidig produksjonsintegrasjon skal være serverkontrollert og avgrenset til nødvendig publisering. Matredaktøren skal aldri håndtere GitHub-tilgang, deploy-hooks eller API-nøkler.

I denne oppgaven skal hele kjeden implementeres og testes mot isolert infrastruktur. Dersom ekte isolert deploy ikke er tilgjengelig, test det lokale bygge- og prerenderingsløpet, og merk ekstern deploy-verifisering som ikke kjørt.

Ikke presenter en simulert deploy som en faktisk vellykket Cloudflare-publisering.

14.4 Feilhåndtering

Dersom en publisering feiler:

* Behold forrige fungerende offentlige versjon.
* Behold kladden og den mislykkede revisjonen.
* Vis forståelig feilstatus.
* Ikke aktiver en delvis generert revisjon.
* Ikke bland forskjellige revisjoner på forskjellige språk.
* Ikke publiser tomme sider dersom innholdskilden er utilgjengelig.
* Gjør det mulig å prøve igjen.

React skal ikke hente en nyere, upublisert eller mislykket revisjon som avviker fra den forhåndsrendrede HTML-en.

⸻

15. Versjonshistorikk og tilbakeføring

Opprett en enkel versjonshistorikk innenfor matområdet.

Vis:

* Dato og klokkeslett.
* Hvem som utførte endringen.
* Kort beskrivelse av endringene.
* Publiseringsstatus.
* Gjeldende publiserte versjon.
* Mulighet til å forhåndsvise en tidligere revisjon.

En autorisert matredaktør eller administrator skal kunne gjenopprette en tidligere publisert matrevisjon.

Tilbakeføring skal:

* Kreve en tydelig bekreftelse.
* Kun påvirke matinnholdet.
* Bevare historikken.
* Gjenopprette tilhørende serveringsdata, oversettelser, priser, bilder og PDF-referanser.
* Gå gjennom den samme kontrollerte publiseringsflyten.
* Generere én samlet byggejobb for alle seks språk.

Ikke rull tilbake hele nettstedet eller andre kodeendringer for å gjenopprette en matrevisjon.

⸻

16. Bevar SEO, ytelse og eksisterende funksjonalitet

Det offentlige nettstedet skal fremstå som i dag, med unntak av innhold som redaktøren bevisst har endret.

Bevar:

* Eksisterende URL-er.
* Eksisterende språkstruktur.
* Canonical.
* Hreflang.
* Metadata.
* Sitemap-struktur.
* Navigasjon.
* Design og responsivt oppsett.
* Eksisterende bildeoptimalisering.
* Strukturerte data.
* Nåværende arrangementsflyt.
* Heistider og dynamiske driftsopplysninger.
* Eksisterende analyse- og sporingsoppsett.

Kontroller at publisert matinnhold finnes direkte i forhåndsrendret HTML før JavaScript kjører.

Unngå:

* Unødvendige databasekall per offentlig sidevisning.
* Nye avhengigheter som ikke er nødvendige.
* Dobbelt lagret innhold som krever manuell synkronisering.
* At offentlig side blir avhengig av at redaktørens backend til enhver tid er tilgjengelig.
* Hydreringsfeil og synlig utskifting mellom gammel og ny revisjon.
* Regressjoner i ytelse, SEO eller tilgjengelighet.

⸻

17. Fase 3 – Obligatorisk godkjenningstest

Ikke avslutt oppdraget etter at kode er skrevet.

Gjennomfør faktiske tester i det isolerte miljøet.

Bruk minst:

* Én testkonto med kun rollen Matredaktør.
* Én testkonto med eksisterende redaktørrolle og tilgang til Innsendinger.
* Én isolert administratorkonto for rolleadministrasjon.
* Én anonym bruker uten innlogging.

Bruk syntetiske testdata. Ikke kopier ekte innsenderopplysninger til testmiljøet.

Test A – Innlogging og navigasjon

1. Åpne /admin/login/.
2. Logg inn som Matredaktør.
3. Kontroller at brukeren lander direkte på Mat og drikke.
4. Kontroller at uvedkommende menyvalg ikke vises.
5. Last siden på nytt.
6. Logg ut og inn igjen.
7. Kontroller at riktig tilgang og landingsside opprettholdes.

Test B – Romjulsåpningstid over midnatt

Bruk Heiskroa dersom stedet finnes i dagens innhold.

Registrer følgende isolerte testendring:

* Dato: 27.12.2026.
* Åpner: 18.00.
* Stenger: 02.00 neste dag.

Kontroller at:

* Åpningstiden kan registreres uten teknisk bistand.
* Kladden lagres korrekt.
* Redaktøren kan åpne kladden igjen.
* Riktig dato og klokkeslett vises i forhåndsvisningen.
* Serveringsstedet vises som åpent 27. desember kl. 23.30.
* Serveringsstedet vises som åpent 28. desember kl. 01.30.
* Det aktuelle intervallet er avsluttet 28. desember kl. 02.00.
* Etterfølgende ordinære åpningstider fungerer korrekt.
* Både Mat og drikke og Åpningstider viser samme informasjon der de overlapper.
* Heistidene er uendret.

Bruk kontrollert testklokke eller datostyrt forhåndsvisning. Ikke endre produksjonsklokke eller offentlig innhold.

Test C – Menypunkt og pris

Velg ett eksisterende menypunkt og registrer en tydelig testpris, eksempelvis 189 kr, forutsatt at dette er en faktisk endring.

Dersom det ikke finnes en strukturert nettmeny i dagens løsning, bruk et tydelig merket syntetisk menypunkt i testmiljøet.

Kontroller at:

* Prisen kun må endres én gang.
* Prisen vises korrekt på alle seks språk.
* Prisendringen ikke endrer allergenopplysninger.
* Andre menypunkter beholder sine verdier.
* Eventuelle PDF-er ikke utilsiktet endres.
* Redaktøren får relevant påminnelse om eventuell uoverensstemmelse mellom PDF og nettmeny.

Test D – Kladd og forhåndsvisning

Kontroller at:

* Lagring av kladd ikke starter en byggejobb.
* Uinnlogget bruker fortsatt ser forrige publiserte revisjon.
* Kladden overlever utlogging og ny innlogging.
* Forhåndsvisningen viser de nye verdiene.
* Upublisert innhold ikke er offentlig tilgjengelig.
* Forhåndsvisning ikke starter en publiseringsjobb.

Test E – Publisering på alle seks språk

Publiser romjulsåpningstiden og prisendringen samlet i én handling til det isolerte testmiljøet.

Kontroller og dokumenter:

* Nøyaktig én byggejobb.
* Én felles revisjonsidentifikator.
* Samme revisjon i React og forhåndsrendret HTML.
* Samme underliggende åpningstid og pris på alle seks språk.
* Korrekt språktilpasset visning.
* Ingen utilsiktede endringer på andre sider.
* Riktig overgang fra kladd til publisering pågår og publisert.

Lever resultatene i denne tabellen.

Språk	Mat og drikke i nettleser	Mat og drikke i HTML uten JS	Åpningstider i nettleser	Åpningstider i HTML uten JS	Pris korrekt	Samme revisjon
Norsk						
Engelsk						
Tysk						
Nederlandsk						
Dansk						
Svensk						

Kontroller HTML ved å lese det faktiske genererte HTML-dokumentet eller den opprinnelige HTTP-responsen før JavaScript kjører.

En inspeksjon av ferdig rendret DOM etter at React har kjørt er ikke tilstrekkelig dokumentasjon.

Test F – Tilgangsbegrensninger

Mens du er innlogget som Matredaktør, kontroller følgende i det isolerte testmiljøet:

* Direkte åpning av den faktiske Innsendinger-ruten.
* Forsøk på å lese syntetiske arrangementsinnsendinger.
* Forsøk på å lese syntetiske innsenderopplysninger.
* Forsøk på å endre et testarrangement.
* Forsøk på å endre heistider.
* Forsøk på å endre navigasjon.
* Forsøk på å endre en annen side.
* Forsøk på å endre egen rolle.
* Forsøk på å endre en annen brukers tilgang.
* Forsøk på å administrere filer utenfor matområdet.
* Forsøk på å publisere innhold utenfor matområdet.

Gjennomfør avgrensede negative autorisasjonstester på relevante lag med syntetiske testobjekter.

Kontroller at backend og database avviser handlingene uavhengig av frontend.

Dokumenter forventet og faktisk resultat. En skjult knapp alene teller ikke som bestått tilgangstest.

Test G – Eksisterende redaktør

Logg inn som eksisterende redaktør i testmiljøet.

Kontroller at:

* Dagens innlogging fungerer.
* Dagens landingsside er bevart.
* Innsendinger fortsatt kan åpnes.
* Eksisterende autoriserte handlinger på syntetiske arrangementer fungerer.
* Eksisterende oversettelsesflyt fungerer.
* Redaktøren ikke har fått utilsiktede nye rettigheter.
* Ingen nye tilgangsregler har blokkert dagens funksjoner.

Test H – Invitasjon og fjerning av tilgang

Test med isolert konto og simulert e-postlevering.

1. Opprett eller inviter en syntetisk testbruker gjennom administratorflyten.
2. Tildel rollen Matredaktør.
3. Bekreft riktig tilgang.
4. Fjern rollen.
5. Kontroller at videre beskyttede handlinger avvises, også fra en eksisterende sesjon.
6. Kontroller at eventuelle andre legitime roller ikke fjernes.

Ingen ekte invitasjon skal sendes.

Test I – Mislykket publisering

Fremprovoser en kontrollert feil i den isolerte publiseringsjobben.

Kontroller at:

* Feilen vises i redaktørgrensesnittet.
* Forrige fungerende revisjon fortsatt er tilgjengelig.
* Ingen språk viser delvis oppdatert innhold.
* Kladden er bevart.
* En ny publisering kan forsøkes.
* Det ikke oppstår utilsiktede duplikatjobber.

Test J – Tilbakeføring

Gjenopprett revisjonen fra før endringene i romjulsåpningstid og pris.

Kontroller at:

* Tidligere åpningstid gjenopprettes.
* Tidligere pris gjenopprettes.
* Alle seks språk er konsistente.
* Forhåndsrendret HTML og React samsvarer.
* Tidligere bilder og PDF-referanser fungerer.
* Kun én samlet byggejobb kjøres for tilbakeføringen.
* Revisjonshistorikken er intakt.
* Andre sider og arrangementer er uendret.

Test K – Oversettelser

Endre en norsk beskrivelse uten å oppdatere den engelske oversettelsen.

Kontroller at:

* Engelsk markeres som trenger gjennomgang.
* Siste godkjente engelske tekst beholdes.
* Nye priser og åpningstider likevel vises korrekt på engelsk.
* Manuelt redigert tekst ikke overskrives automatisk.
* Allergenfakta er uendret.

Gjenta relevante kontroller for øvrige språk.

Test L – Mobil, desktop og teknisk kvalitet

Gjennomfør relevante tester for:

* iPhone-visning, eksempelvis 390 × 844.
* Smal mobilvisning.
* Desktop.
* Tastaturnavigasjon.
* Kontrast og tilgjengelighet.
* Skjemavalidering.
* Bildeopplasting.
* PDF-opplasting.
* Ugyldige filtyper.
* Samtidige redigeringsøkter.
* Dobbeltklikk på publisering.
* TypeScript.
* Lint.
* Eksisterende automatiserte tester.
* Produksjonslignende lokalt bygg.
* Prerendering av alle seks språk.
* Hydreringsfeil og nettleserkonsoll.

Bruk prosjektets eksisterende testverktøy der disse finnes. Suppler med relevante automatiserte tester for den nye funksjonaliteten.

⸻

18. Fase 4 – Dokumentasjon og leveranse

Når implementeringen og testingen er gjennomført, skal du levere en kort, konkret og etterprøvbar rapport på norsk.

A. Forhåndsvisning

Oppgi:

* Klikkbar lenke til den isolerte forhåndsvisningen.
* Lenke til innloggingssiden i forhåndsvisningen.
* Lenke til Mat og drikke i forhåndsvisningen.
* Hvordan jeg kan teste matredaktørrollen gjennom en sikker testkontoflyt.
* Hvilken utviklingsgren eller revisjon som er brukt.
* Hvilken isolasjon som faktisk er etablert.

Ikke oppgi passord eller hemmeligheter i rapporten.

B. Hva som er bygget

Gi en kort endringsliste som dekker:

* Autentisering og rolle.
* Tilgangsstyring.
* Redaktørgrensesnitt.
* Serveringssteder.
* Meny og priser.
* Åpningstider og datounntak.
* Bilder og PDF.
* Oversettelser.
* Kladd og forhåndsvisning.
* Publisering og prerendering.
* Versjonshistorikk og tilbakeføring.

Oppgi sentrale filer, databasemigreringer og funksjoner som er opprettet eller endret.

C. Visuell dokumentasjon

Legg ved faktiske skjermbilder fra den implementerte forhåndsvisningen av:

1. Matredaktørens oversikt etter innlogging.
2. Redigering av et serveringssted.
3. Registrering av åpningstid over midnatt.
4. Redigering av et menypunkt og pris.
5. Språkoversikten.
6. Forhåndsvisning av kladd.
7. Publiseringsstatus.
8. Revisjonshistorikk.
9. Mobilvisning.
10. Avvist tilgang til Innsendinger.

Bruk faktiske skjermbilder fra løsningen. Ikke erstatt dem med mockups.

D. Testresultater

Bruk kun følgende teststatuser:

* BESTÅTT – faktisk gjennomført med forventet resultat.
* FEILET – faktisk gjennomført med avvik.
* IKKE KJØRT – ikke gjennomført eller ikke mulig å verifisere.

Lever en tabell i dette formatet.

Test	Forventet resultat	Faktisk resultat	Status	Dokumentasjon
Innlogging som Matredaktør				
Riktig landingsside				
Romjulsåpningstid over midnatt				
Prisendring				
Lagring av kladd				
Forhåndsvisning				
Alle seks språk				
HTML før JavaScript				
Én byggejobb				
Avvist tilgang til Innsendinger				
Avvist endring utenfor matområdet				
Eksisterende redaktørflyt				
Fjerning av tilgang				
Mislykket publisering				
Tilbakeføring				
Oversettelsesstatus				
Mobil og tilgjengelighet				
Bygg og prerendering				

Legg ved relevante testlogger, jobbidentifikatorer, revisjonsidentifikatorer og utdrag fra generert HTML uten hemmeligheter eller personopplysninger.

Oppgi eksplisitt hvilke tester som er gjennomført mot ekte isolerte tjenester, hvilke som er simulert, og hvilke som ikke er kjørt.

En kodegjennomgang, en vellykket kompilering eller en simulert respons er ikke tilstrekkelig grunnlag for å erklære en full funksjonstest bestått.

E. Før eventuell produksjonssetting

Lever en separat og prioritert sjekkliste over det som gjenstår før produksjon, inkludert:

* Nødvendige databasemigreringer.
* Tilgangsregler.
* Eventuell konfigurasjon av bildelagring.
* Nødvendige serverfunksjoner.
* Eventuelle miljøvariabler, kun navn og formål.
* Fremtidig integrasjon med produksjonens publiseringsmekanisme.
* Førstegangsimport av eksisterende innhold.
* Kontroll av eksisterende redaktørroller.
* Opprettelse og invitasjon av den faktiske matredaktøren.
* Verifisering etter produksjonssetting.
* Konkret tilbakeføringsplan.
* Eventuelle kostnader og nye driftsavhengigheter.

Skill tydelig mellom nødvendige tiltak og valgfrie forbedringer.

F. Bekreftelse på produksjonsstatus

Avslutt rapporten med en eksplisitt status for hvert punkt nedenfor, basert på det du faktisk har kunnet kontrollere.

Kontrollpunkt	Status
Produksjonsnettstedet er uendret	
Ingen merge eller commit til main	
Ingen produksjonsdeploy utløst	
Ingen endringer i produksjonsdatabasen	
Ingen endringer i produksjonens autentisering	
Ingen ekte brukerkonto opprettet	
Ingen ekte invitasjon sendt	
Ingen endringer i produksjonens bildelagring	
Ingen migrering bort fra Lovable	
Ingen endringer i eksisterende arrangementsflyt	
Ingen endringer i heistider	
Ingen endringer i offentlig URL-struktur eller SEO-oppsett	

Dersom et punkt ikke kan bekreftes, skriv Ikke verifisert og forklar hvorfor.

⸻

19. Definisjon av ferdig

Oppdraget er ferdig når det finnes en fungerende, isolert og testbar forhåndsvisning der en bruker med kun rollen Matredaktør kan:

1. Logge inn gjennom eksisterende /admin/login/.
2. Komme direkte til Mat og drikke.
3. Redigere et serveringssted.
4. Endre en romjulsåpningstid som går over midnatt.
5. Oppdatere en menypris én gang for alle språk.
6. Administrere bilder og meny-PDF.
7. Lagre og gjenåpne en kladd.
8. Forhåndsvise innholdet.
9. Publisere til isolert testmiljø uten teknisk bistand.
10. Se konsistente endringer på alle seks språk.
11. Se samme publiserte innhold i React og forhåndsrendret HTML.
12. Gjenopprette en tidligere publisert matrevisjon.
13. Bli reelt avvist ved tilgangsforsøk utenfor matområdet.

Samtidig skal eksisterende redaktører fremdeles kunne bruke Innsendinger og sine øvrige funksjoner som før.

Prioriter en komplett, sikker og fungerende redaktørflyt fremfor ekstra funksjonalitet og kosmetiske endringer.

Ikke stopp etter en analyse eller implementeringsplan dersom du kan fortsette trygt med isolert implementering og testing.

Dersom det finnes en teknisk hindring, beskriv nøyaktig hvilken ressurs, tilgang eller isolasjon som mangler, hvilke deler du har fullført, og hvilke tester som gjenstår.

Stopp ved ferdig testet forhåndsvisning. Ingen produksjonssetting, databaseendring i produksjon, merge til main, migrering fra Lovable eller ekte brukerinvitajon før jeg har gitt en separat og uttrykkelig godkjenning.