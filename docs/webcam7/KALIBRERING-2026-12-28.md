# Kamera 7 og 6: nytt linsefilter, 28.12.2026

## Årsak

Kamera 7 sto fast på et bilde fra 27.12 kl. 15:10, og 0 av dagens 66 bilder ble godkjent. Filteret
sammenlignet med maler fra september. Siden 18.12 har en snøkanon stått i hjørnet av bildet, og
bakken og taket er dekket av snø. Derfor ble også klare bilder avvist, ikke bare bilder med snø og tåke.

## Løsning

Filteret (`backend/supabase/functions/_shared/webcam/rightLens.ts`) ser på retningen til kantene i to
adskilte deler av bildet, og begge må peke mot høyre linse:

- **Nær:** tak og søyle på stolheisen (venstre linse) eller åpen himmel og bakke (høyre linse). Dette er
  få meter fra kameraet og synes også i tåke.
- **Fjern:** heismasten (venstre linse) eller bakkekanten mot himmelen (høyre linse).

Hjørnene der snøkanonen står, er holdt utenfor. Et bilde som filteret for kamera 6 godkjenner, kan aldri
bli brukt på kamera 7. Svart-hvitt nattbilder avvises.

## Måling

1045 bilder fra 4. til 28. desember er sortert og kontrollert ved gjennomsyn: 569 fra venstre linse, 470 fra høyre linse og
6 som ikke kan avgjøres. Malene er laget av oddetallsdager. Partallsdager ble bare brukt til test.

| | Gammelt filter | Nytt filter |
| --- | --- | --- |
| Feil linse godkjent (av 575) | 0 | 0 |
| Dagbilder fra høyre linse, kalibreringsdager | 57 av 173 | 166 av 173 |
| Dagbilder fra høyre linse, testdager | 67 av 162 | 160 av 162 |
| Dagbilder fra høyre linse 28.12 | 0 av 23 | 22 av 23 |
| Nattbilder fra høyre linse | 20 av 135 | 0 av 135 (med vilje) |

Grensen for godkjenning er 0,15. Det venstrebildet som kom nærmest, fikk -0,01.

## Kamera 6

Kamera 6 mistet dagbilder av samme årsak. Det gamle filteret er beholdt uendret, og den nye metoden er lagt
til: et bilde godkjennes når minst ett av filtrene er sikkert på venstre linse. Grensen for den nye metoden er
0,10. Det bildet fra feil linse som kom nærmest i dagslys, fikk -0,15.

| | Gammelt filter | Begge samlet |
| --- | --- | --- |
| Feil linse eller uleselig godkjent (av 476) | 0 | 0 |
| Dagbilder fra venstre linse | 271 av 382 | 374 av 382 |
| Dagbilder fra venstre linse 28.12 | 7 av 22 | 20 av 22 |

## Begrensninger

- Filtrene er bare målt på desemberbilder. Kontroller det når snøen går, og hvis kameraet flyttes.
