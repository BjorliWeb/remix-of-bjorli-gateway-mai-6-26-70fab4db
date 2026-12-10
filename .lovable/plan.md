# Webkamera 7 – høyre linse på toppstasjonen (forhåndsvisning, ingen aktivering)

## Slik fungerer kamera 6 i dag (bekreftet)

Kildekode:
- `webcam6-refresh` henter bildelisten til webcam.io P4dKmP (siste 3 timer), tar **bare det nyeste bildet**, sjekker kilde-URL og innholdshash, og kjører en fast linsegjenkjenning (`lensFilter.ts`) med referansemaler for både venstre og høyre linse.
- Bare godkjente venstrebilder lagres i den private lagringen `webcam6`. Nåværende og forrige bilde beholdes.
- Tidspunkt: «captured» bare når nøkkelen (UTC) stemmer med webcam.io sin norske lokaltid, ellers «fetched».
- `webcam6-image` leverer metadata (cache 60 s) og bildet via hash-versjonert adresse (cache 1 år). Siden spør hvert 5. minutt.

Bekreftet i produksjon nå:
- Tidsjobben `webcam6-refresh-every-5-min` kjører hvert 5. minutt og er aktiv. Backend svarer normalt.
- Siste sjekk 16:30 UTC, siste publiserte venstrebilde 14:55 UTC med verifisert opptakstid.
- Totalt 21 609 sjekker, 1 458 godkjent, 2 183 avvist, **5 668 feil (~26 %)**. Feilårsaken er ikke kartlagt ennå.
- `latest.jpg` returnerer i dag en videresending (302) til webcam.io, ikke et bilde direkte. Hva den ender i er ikke testet ennå.

Viktig begrensning: Jobben ser bare på det nyeste bildet per sjekk. Kommer det to opplastinger mellom to sjekker, hoppes den ene over. For nr. 7 kan det bety at høyrebilder går tapt.

## Plan

1. **Kartlegg kilden (bare lesing)**
   - Følg `latest.jpg` til slutt: bildetype, oppløsning, cache-headere, og om den bare gjenspeiler nyeste bilde.
   - Les bildelisten flere ganger med 5 minutters mellomrom og logg nøkler, tidspunkt og hvilken linse filteret tror det er. Dokumenter om høyrebilder dukker opp og om de forsvinner mellom sjekker.
   - Se etter linseinformasjon i kilden (felt, filnavn). Finnes ingen, brukes motivgjenkjenning.
   - Kartlegg feilene i de 5 668 sjekkene (rapporteres, endres ikke).

2. **Felles henting, to uavhengige utfall**
   - Én henting per sjekk for begge kort, ingen ekstra jobb.
   - Behandle **alle nye bilder siden sist sjekket nøkkel**, ikke bare det nyeste. Det løser tapte høyrebilder. Venstrebildene behandles likt som i dag.
   - Hvert bilde klassifiseres én gang. Kravet for høyre er positiv identifikasjon: høy høyre-skår, tydelig margin mot venstre, ingen tak oppe til venstre og nok lys. «Ikke venstre» betyr ikke «høyre».
   - Usikre bilder, kildefeil og duplikater (URL eller hash) endrer verken bilde eller tidspunkt.

3. **Egen lagring og egen visning for nr. 7**
   - Egen tilstandsrad og egen mappe for nr. 7, med egen hash, egen cacheversjon og eget tidspunkt. Bildet og metadataene publiseres samtidig.
   - Les-funksjonen får en parameter for kamera 7. Kamera 6 sin adresse og oppførsel endres ikke.

4. **Kort på siden**
   - «Webkamera 7 Stolheis toppstasjon» rett etter nr. 6, med samme kort, størrelse, bildeformat og samme stor visning. Ingen ny forstørrelse.
   - Linsen står i tittel/alternativtekst (venstre/høyre) på alle seks språk.
   - «Bildet er fra …» bare med verifisert opptakstid, ellers «Hentet …», i norsk tid med dato ved behov. Ingen «LIVE» og ingen aldersvarsel på nr. 7.
   - Før første godkjente høyrebilde: «Venter på bilde fra høyre linse». Aldri bildet fra nr. 6 som reserve.
   - Kamera 1–5, nr. 6 og værvarselet beholdes. Avvik på nr. 6 rapporteres, men endres ikke.

5. **Isolert testing, ingenting aktiveres**
   - Den nye logikken skrives som rene funksjoner og testes lokalt med lagrede bilder. Den skriver ikke til kamera 6 sin lagring.
   - Testbildene holdes atskilt fra referansebildene. Dekker dagslys, mørke, tåke og snøvær der det finnes bilder. Manglende dekning rapporteres.
   - Tester: nr. 6 er fortsatt venstre, nr. 7 er høyre, sekvensen venstre → høyre → venstre oppdaterer bare riktig kort, duplikater, kildefeil, usikre bilder, venteteksten, separat cache, og kortet på mobil og desktop.
   - Tidsjobben, produksjonsfunksjonen og databasen endres ikke. Den nye funksjonskoden og databaseendringen legges som forslag under `docs/` og deployes ikke.
   - Kortet for nr. 7 vises bare i forhåndsvisningen, bak et av/på-flagg som står av utenfor forhåndsvisningen.

## Leveranse
- Forhåndsvisningslenke med kortet for nr. 7 (med testbilde eller ventetekst, siden backend ikke er aktivert).
- Ett verifisert bilde fra hver linse, med kilde og tidsinformasjon.
- Hva som er gjenbrukt fra nr. 6, testresultater, feilaktige godkjenninger og avvisninger, begrensninger.
- Kostnad: ingen ny jobb og ingen ny tjeneste. Litt mer lagring (2 bilder) og litt mer analyse når flere bilder behandles per sjekk.
- Nøyaktige steg som gjenstår for aktivering: databaseendring, deploy av to funksjoner, slå på flagget, publisere.

## Tekniske detaljer
- Ny tabell `webcam7_state` (eller en `lens`-kolonne). Velges etter kartleggingen, foreslås som SQL under `docs/security/pending`-mønsteret og testes i den lokale PostgreSQL-oppsettet.
- `lensFilter.ts` får `classifyRight()` med egne terskler som stilles inn på merkede arkivbilder. `classify()` for venstre endres ikke.
- `webcam6-refresh` refaktoreres til «behandle alle nye nøkler, eldste først», med `last_seen_key` per linse. Forslaget ligger i en patch og deployes ikke.
- `webcam6-image?cam=7` leser bare tilstanden til nr. 7. Uten parameter er alt som før.
- Frontend: `Webcam6Image` gjøres generisk med kamera-prop, slik at nr. 6 rendres helt likt. Oversettelser legges i eksisterende i18n.
