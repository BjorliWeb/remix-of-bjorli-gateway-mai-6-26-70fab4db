# Matredaktør – diagnose og løsningsforslag for «Kladden ble ikke lagret»

Undersøkelsen er gjort lesende. Ingenting er endret i kode, database eller publisering.

## 1. Hva som faktisk er feil

Tabellen over serveringssteder (`food_venues`) er tom i produksjon. Lagrefunksjonen `save_food_draft` slår opp stedet der før den lagrer, finner ingenting og avbryter med feilen `unknown_food_venue`.

Bekreftet i produksjon:

- Databaseloggen viser fem `unknown_food_venue` (kode P0001) 15.12 mellom kl. 11.15 og 11.20 norsk tid – ett per lagreforsøk.
- `food_venues` har 0 rader. Det publiserte innholdet (førstegangsimporten) inneholder derimot alle fire stedene: fjellkafe, loftet, heiskroa og fjellbua.
- Ingen kladder finnes. Ingenting er overskrevet eller gått tapt i databasen.

## 2. Hvorfor feilen oppstår

I det isolerte utkastet ble de fire stedene lagt inn av testdatafilen `db/seed.sql`. Den filen kjøres bare i utkastets egen database. Migrasjonen som opprettet tabellene i produksjon (`0008_food_content.sql`) oppretter tabellen, men legger ikke inn radene, og førstegangsimporten (`docs/matredaktor/initial-revision.sql`) legger bare inn innholdsrevisjonen. Stedene kom derfor aldri med over.

Følgende er kontrollert og er ikke årsaken:

- Tilgang, roller og to-trinns innlogging: funksjonen kom forbi tilgangssjekken (ellers ville feilen vært `food_access_denied`).
- Ukeplanen og åpningstidene som ble registrert: valideringen i skjemaet ble passert, og databasen kom aldri så langt som til innholdet.
- Revisjons-ID, versjonsnummer og samtidighetskontroll: aktiv revisjon finnes og er publisert, versjon 0 er riktig for første kladd.
- Datastruktur: skjemaet og databasen bruker samme felter.

Feilmeldingen i skjemaet er misvisende. Den viser samme tekst («Tilgangen kan ha gått ut, eller innholdet er ugyldig») for alle feil unntatt redigeringskonflikt.

## 3. Hvem feilen gjelder

Begge. Administrator og matredaktør bruker samme funksjon, og den feiler for alle steder, ikke bare Fjellkafeen.

## 4. Andre berørte deler

Følger av samme feil:

- Publisering og forkasting av kladd er umulig, fordi begge forutsetter en lagret kladd.
- Opplasting av bilder og PDF kan gjennomføres, men filene kan ikke lagres inn i en kladd.
- Tilbakeføring er ikke berørt av denne feilen, men det finnes bare én revisjon å gå tilbake til.

Rester fra testmiljøet (punkt 3 i bestillingen):

| Område | Funn | Vurdering |
|---|---|---|
| «…i en isolert forhåndsvisning» | Bare tekst | Rettes |
| Publisering | Bruker den ekte byggetjenesten i produksjon; testgrenen er utilgjengelig der | Logikken er riktig, men tekstene «Publisert i forhåndsvisningen» og «Den isolerte byggejobben» er misvisende |
| Invitasjon av matredaktør | Testlogikk kjører faktisk i produksjon: kontoen opprettes med bekreftet e-post, rollen tildeles, og ingen e-post sendes | Teksten er altså sann, men oppførselen er ikke ment for produksjon. Krever din avgjørelse, se punkt 5 |
| Testinnlogging (`food-test-access`) | Avviser alt utenfor lokalt testmiljø; siden lastes ikke på bjorli.no | Ufarlig, ingen endring |
| Kontroll av publisert nettsted | Bruker `FOOD_PUBLIC_SITE_URL`, som er satt; testadressen brukes bare lokalt | Riktig |
| Filopplasting | Lagrer i den private kladdelagringen | Riktig |
| Lagring for publiserte filer (`food-public`) | Lagringsområdet finnes ikke i produksjon, bare lesereglen. Publiserte bilder og PDF-er kopieres inn i selve nettstedet under bygging, så området trengs ikke | Lesereglen er en rest og er den som sikkerhetsskanningen nå flagger. Foreslås fjernet, etter din godkjenning |

Ikke verifisert: hele publiseringsløpet i produksjon med bilde og PDF. Det har aldri kunnet kjøres der, fordi lagringen stoppet først.

## 5. Konkrete endringer

**A. Rettingen (database, én liten endring)**

- Legg inn de fire stedene i `food_venues` med samme slug og rekkefølge som i det publiserte innholdet (fjellkafe 1, loftet 2, heiskroa 3, fjellbua 4). Endringen hopper over rader som allerede finnes.
- Ingen endring i tilgangsregler, to-trinns innlogging, funksjoner, innhold, kontoer eller roller.

**B. Tydeligere feilmeldinger (skjemaet)**

Egen tekst per årsak, med hva brukeren må gjøre: tilgangen har gått ut (logg inn med to-trinns kode på nytt), redigeringskonflikt, ugyldig innhold, og teknisk feil hos oss (ikke brukerens feil, prøv senere). Ulagrede endringer blir stående i skjemaet ved alle feil, slik de gjør i dag.

**C. Brukeropplevelse (skjemaet)**

- Automatisk rulling og fokus til riktig skjema ved «Rediger åpningstider», «Rediger meny», «Oppdater meny-PDF» og «Forhåndsvis», uten bevegelse for brukere som har slått av animasjoner.
- «Kontroller en dato og et klokkeslett» blir «Test åpningstidene dine», med forklaring om at testen ikke endrer nettstedet.
- Resultatet skiller tydelig mellom «Åpent», «Stengt» og «Åpningstider mangler», med tekst og ikke bare farge.
- Testhenvisningene fjernes: «isolert forhåndsvisning», «Publisert i forhåndsvisningen», «Den isolerte byggejobben», «I utkastet registreres invitasjoner simulert».

**D. Avgjørelser du må ta (gjøres ikke uten svar)**

- Invitasjoner: enten beholde dagens oppførsel med ærlig tekst («Kontoen opprettes uten e-post; personen setter passord via Glemt passord»), eller sende en ekte invitasjon på e-post. Det siste endrer en backend-funksjon.
- Fjerne den ubrukte lesereglen for `food-public`.

Simonas konto og rettigheter røres ikke i noen av alternativene.

## 6. Gjennomføring uten å påvirke resten

1. Bygg og test B og C i et isolert utkast med egen database. Der legges A inn som migrasjon, og `food_venues` tømmes først for å gjenskape produksjonsfeilen.
2. Etter godkjent test: kjør A i produksjon. Den legger bare til fire rader i en tabell ingen besøkende leser, og utløser ingen bygging.
3. B og C følger neste godkjente publisering. Produksjonens deploy-hook utløses ikke av dette arbeidet.

Arrangementsfunksjonene deler ingen tabeller eller funksjoner med matredaktøren utover rolle- og MFA-sjekken, som ikke endres.

## 7. Test og tilbakeføring

Tester i isolert utkast med produksjonslik struktur og bare testdata:

- Feilen gjenskapes med tom stedstabell, og forsvinner etter rettingen.
- Administrator lagrer onsdag 10.00–17.00. Matredaktør gjør det samme.
- Kladden finnes etter ny innlogging.
- Flere ukedager, datounntak og åpningstid over midnatt.
- Menypriser, bilde og PDF lagres.
- Publisering og tilbakeføring, med kontroll av alle seks språk.
- Uten to-trinns kode avvises lagring fortsatt.
- Arrangementstestene og hele testpakken består; bygg og prerender uten feil.
- Rulling, fokus og nye tekster kontrolleres på mobil og desktop, med tastatur.

I produksjon etter A: du lagrer onsdag 10.00–17.00 for Fjellkafeen, og jeg bekrefter at kladden står i databasen og at loggen er uten `unknown_food_venue`.

Tilbakeføring:

- A: radene kan slettes så lenge ingen kladd er lagret. Etter første kladd lar vi dem stå; de er ufarlige.
- B og C: vanlig tilbakestilling av koden.

## Tekniske detaljer

- Rotårsak: `SELECT id FROM public.food_venues WHERE slug = p_venue_slug` gir NULL → `RAISE EXCEPTION 'unknown_food_venue'`.
- Rettingen: `INSERT INTO public.food_venues (slug, display_order) VALUES … ON CONFLICT (slug) DO NOTHING`, kjørt som migrasjon fordi den hører til en manglende del av tabellopprettelsen.
- Berørte filer for B og C: `src/pages/AdminFoodEditor.tsx`, `src/components/admin/food/FoodOpeningEditor.tsx`, eventuelt `src/lib/food/editorTools.ts` med tester.
- Feilkoder som skal skilles: `food_access_denied` (42501), `edit_conflict`, `invalid_food_draft`, `invalid_base_revision`, `unknown_food_venue`, `missing_food_source`.
