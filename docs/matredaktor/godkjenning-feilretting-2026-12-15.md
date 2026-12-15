# Godkjenning av feilretting – Matredaktør

Jeg godkjenner gjennomføring av A, B og C samt utvikling
og testing av begge tiltakene under D, med følgende
presiseringer og avgrensninger.

Les hele instruksen før du starter.

## 1. Reparasjon av produksjonsdatabasen

Jeg godkjenner eksplisitt den avgrensede
produksjonsendringen beskrevet i A.

Gjenskap først feilen i et verifisert isolert testmiljø
med egen database.

Bekreft at unknown_food_venue oppstår før rettingen,
og at den forsvinner etter rettingen.

Når testen består, kan du gjennomføre den avgrensede
databaseendringen i produksjon.

Opprett de fire manglende radene i food_venues:

- fjellkafe – 1
- loftet – 2
- heiskroa – 3
- fjellbua – 4

Bruk en idempotent migrasjon med ON CONFLICT DO NOTHING.

Kontroller før og etter migrasjonen:

- Antall serveringssteder.
- Slug og rekkefølge.
- Samsvar med aktiv publisert revisjon.
- At ingen eksisterende data er overskrevet.
- At migrasjonen ikke har utilsiktede triggere
  eller starter et produksjonsbygg.

Ikke endre eksisterende innhold, priser, åpningstider,
bilder, revisjoner, brukere eller roller.

Ikke opprett kunstige testkladder i produksjon.

Gi meg beskjed så snart produksjonsdatabasen er
reparert, slik at jeg kan prøve å lagre onsdag
10.00–17.00 igjen.

Fortsett deretter selvstendig med resten av
arbeidet i det isolerte utkastet.

## 2. Kontroller hele overgangen fra utkast til produksjon

Dette er et nytt obligatorisk kontrollpunkt.

Undersøk om andre nødvendige data eller avhengigheter
kun finnes i db/seed.sql eller i testmiljøet.

Sammenlign lesende:

- Databasetabeller og nødvendige grunndata.
- Migrasjoner.
- Databasefunksjoner.
- Tilgangsregler og lagringsområder.
- Edge Functions.
- Miljøvariabler og hemmeligheters tilstedeværelse.
- Revisjoner og publiseringsstatus.
- Oversettelser.
- Bilder og PDF-er.
- Bygge- og publiseringsflyt.
- Invitasjons- og innloggingsflyt.

Ikke vis hemmelige verdier.

Rapporter alle avvik og klassifiser dem etter
konsekvens.

Andre produksjonsendringer enn A krever separat
godkjenning.

## 3. Bedre feilmeldinger

Gjennomfør B som foreslått.

Skill mellom:

- Utløpt innlogging eller manglende MFA.
- Manglende rettigheter.
- Redigeringskonflikt.
- Ugyldig innhold.
- Manglende serveringssted.
- Ugyldig revisjon.
- Manglende datakilde.
- Teknisk feil.

Bruk enkelt norsk språk.

Fortell brukeren hva som har skjedd, om arbeidet er
bevart og hva brukeren skal gjøre videre.

Ikke eksponer SQL, interne feilmeldinger,
personopplysninger eller tekniske hemmeligheter.

Behold ulagrede endringer ved feil.

## 4. Forbedret brukeropplevelse

Gjennomfør C som foreslått.

Alle hurtigknappene på serveringsstedene skal føre
brukeren direkte til riktig redigeringsområde.

Dette gjelder også når samme serveringssted og
samme fane allerede er valgt.

- Rediger åpningstider
- Rediger meny
- Oppdater meny-PDF
- Forhåndsvis
- Legg til bilde

Sørg for riktig rulling og tastaturfokus.

Ta hensyn til fast navigasjon og handlingslinje.
Ingen relevante overskrifter eller felter skal
skjules bak disse.

Behold dagens visuelle design.

## 5. Forbedre registrering av åpningstider

Endre «Opprett ukeplan» til en mer forklarende
handling, eksempelvis «Legg inn faste åpningstider».

Forklar forskjellen mellom:

- Faste åpningstider som gjentas hver uke.
- Datounntak som overstyrer ukeplanen.
- Stengt hele dagen.
- Manglende åpningstider.
- Åpningstid over midnatt.
- Flere åpningstider samme dag.

Gjør det spesielt tydelig at et datounntak
erstatter hele den ordinære dagens åpningstider.

Vis en forståelig oppsummering før lagring dersom
en endring gjør tidligere registrerte åpningstider
utilgjengelige.

Ikke implementer sesongbaserte ukeplaner i denne
runden.

## 6. Test åpningstidene dine

Endre overskriften til:

«Test åpningstidene dine»

Bruk hjelpeteksten:

«Velg en dato og et klokkeslett for å kontrollere
om serveringsstedet vil være åpent. Denne testen
endrer ingenting på nettsiden.»

Vis tre tydelige resultater:

- Åpent – med korrekt stengetid.
- Stengt – utenfor registrerte åpningstider
  eller eksplisitt stengt.
- Åpningstider mangler – ingen registrerte tider.

Manglende informasjon skal aldri presenteres som
bekreftet stengt.

Kontroller også tider som fortsetter fra dagen før
etter midnatt.

Bruk Europe/Oslo.

## 7. Fjern rester fra testmiljøet

Gjennomfør alle foreslåtte tekstendringer.

Kontroller hele matredaktørgrensesnittet for
misvisende referanser til:

- Isolert forhåndsvisning.
- Simulert publisering.
- Simulerte invitasjoner.
- Lokale byggejobber.
- Testmiljø.
- Testdata.

Produksjonsgrensesnittet skal beskrive den faktiske
produksjonsfunksjonaliteten.

Behold samtidig nødvendige sikkerhetssperrer og
tydelig merking i ekte testmiljøer.

## 8. Ekte invitasjoner

Jeg velger alternativet med ekte invitasjoner på
e-post.

Utvikle og test dette i isolert miljø.

En administrator skal kunne invitere en navngitt
matredaktør med eksisterende sikre autentisering.

Mottakeren skal kunne:

1. Motta en personlig invitasjon.
2. Følge en sikker, tidsbegrenset lenke.
3. Velge sitt eget passord.
4. Registrere tofaktorautentisering.
5. Logge inn via /admin/login/.
6. Komme direkte til Mat og drikke.

Kontroller at en invitasjon ikke gir en
uautorisert person tilgang til en eksisterende konto.

Ikke omgå e-postbekreftelse eller MFA.

Test også:

- Eksisterende bruker.
- Utløpt invitasjon.
- Ny utsendelse.
- Feilet e-postlevering.
- Fjerning av tilgang.
- Forsøk på dobbeltinvitasjon.

Bruk testkontoer og kontrollert e-postsimulering
i utkastet.

Ikke send ekte invitasjoner i denne runden.

### Simonas eksisterende konto

Kontroller lesende status for simona@bjorli.no.

Rapporter:

- Om kontoen eksisterer.
- Om rollen food_editor er korrekt.
- Om kontoen er registrert som e-postbekreftet.
- Om det finnes dokumentasjon på faktisk utsendt
  invitasjon.
- Om første innlogging er gjennomført.
- Om MFA er registrert.
- Hvordan Simona skal komme i gang med dagens konto.

Skill mellom registrert e-postbekreftelse i databasen
og dokumentert mottak eller bekreftelse fra brukeren.

Ikke endre kontoen, rollen, passordet eller MFA.
Ikke send e-post eller invitasjon.

## 9. Sikkerhetsfunnet food-public

Jeg godkjenner at du utarbeider og tester fjerning
av den ubrukte leseregelen for food-public.

Bekreft først at regelen ikke har nødvendige
avhengigheter i:

- Publiserte bilder.
- Meny-PDF.
- Historiske revisjoner.
- Tilbakeføring.
- Byggekilden.
- React.
- Prerendering.
- Eksisterende offentlige URL-er.

Test publisering av både bilder og PDF samt
tilbakeføring etter fjerning i isolert miljø.

Kontroller at sikkerhetsfunnet forsvinner ved ny
sikkerhetsskanning.

Ikke fjern regelen i produksjon før separat
godkjenning.

Ikke bruk «Fix all».

De to øvrige sikkerhetsvarslene håndteres separat
etter at matredaktøren er ferdig.

## 10. Obligatoriske tester

Gjennomfør alle testene i den foreslåtte planen.

I tillegg kreves en fullstendig test fra en ny
database som kun er opprettet gjennom de faktiske
produksjonsmigrasjonene og nødvendig førstegangsimport.

Ikke bruk db/seed.sql for å fylle inn manglende
produksjonsavhengigheter i denne testen.

Bekreft at løsningen fungerer fra en ren installasjon.

Test også:

- Administrator og matredaktør hver for seg.
- Første lagring uten eksisterende kladd.
- Redigering og ny lagring av samme kladd.
- Ny innlogging med eksisterende kladd.
- Alle fire serveringssteder.
- Flere samtidige redigeringsøkter.
- Alle seks språk.
- Publisering og tilbakeføring.
- Mobil og desktop.
- Eksisterende arrangementsredaktør.
- Avvisning av uautorisert tilgang.

Rapporter BESTÅTT, FEILET eller IKKE KJØRT for
hvert testområde.

Ikke presenter simulerte tester som verifisert
produksjonsfunksjonalitet.

## 11. Produksjonsbegrensninger

Den eneste produksjonsendringen som er godkjent
i denne runden, er A.

Alt øvrig arbeid gjennomføres i et verifisert
isolert utkast.

Ikke:

- Godta utkastet.
- Merge til main.
- Publisere nettstedet.
- Utløse produksjonens deploy-hook.
- Endre Cloudflare-konfigurasjon.
- Endre Simonas konto.
- Sende ekte invitasjoner.
- Endre produksjonens tilgangsregler.
- Endre andre deler av nettstedet.

Husk at bjorli-staging betjener bjorli.no
i produksjon.

## 12. Leveranse

Lever følgende når arbeidet er ferdig:

1. Bekreftelse på produksjonsrettingen A.
2. Resultat av kontrollen av øvrige avhengigheter.
3. Forhåndsvisningslenke.
4. Kort endringsliste.
5. Dokumenterte testresultater.
6. Status for Simonas eksisterende konto.
7. Status for sikkerhetsfunnet food-public.
8. Gjenstående begrensninger og risiko.
9. Konkret produksjonsplan med tilbakeføring.
10. Anbefaling GO, CONDITIONAL GO eller NO-GO.

Arbeid selvstendig frem til leveransen innenfor
disse rammene.

Stopp før ytterligere produksjonsendringer.