# Egen backend for bjorli.no

Supabase-prosjekt som Bjorli eier selv, uavhengig av Lovable. Koden ligger i `backend/supabase`.
Mappen `/supabase` i roten hører fortsatt til Lovable Cloud og flyttes hit del for del.

Prosjekt: «Bjorli website» (`wgdfawhrzhqnbbuazzup`), Stockholm, organisasjonen Nye Bjorli Skisenter AS.

## Vær

| Del | Oppgave |
| --- | --- |
| `functions/refresh-weather` | Eneste sted som kaller Google Weather. Krever engangsbillett fra databasen. |
| `functions/get-weather` | Offentlig og kun lesing. Brukes av nettsiden. |
| `migrations/*_weather.sql` | Tabeller, lås og tidsplan (`pg_cron` hvert 10. minutt). |

Timevarsel hentes når det er 45 minutter gammelt, og døgnvarsel kl. 07, 12 og 19 norsk tid. Det gir
omtrent 32 Google-kall i døgnet. En feilet henting prøves igjen etter 10 minutter. Utløpte data slettes
etter 1 time (time) og 24 timer (døgn), som Googles EØS-vilkår 23.3 krever.

## Webkamera 6 og 7

| Del | Oppgave |
| --- | --- |
| `functions/refresh-webcams` | Sjekker nye bilder hos webcam.io og velger riktig linse. Krever engangsbillett. |
| `functions/get-webcams` | Offentlig og kun lesing. Gir adressen til godkjent bilde for begge kameraene. |
| `functions/_shared/webcam` | Linsefiltrene og reglene for valg av bilde. |
| `migrations/*_webcams.sql` | Tabeller og tidsplan (`pg_cron` hvert 5. minutt). |

Begge kameraene kommer fra samme strøm (`P4dKmP`). Kamera 6 er venstre linse og bruker bare nyeste bilde.
Kamera 7 er høyre linse og bruker nyeste godkjente bilde. Er linsen usikker, beholdes forrige bilde.
Bildene vises direkte fra webcam.io, så de bruker ikke av datatrafikken i Supabase. webcam.io laster ikke
opp om natten. Måling av filtrene: `docs/webcam7/KALIBRERING-2026-12-28.md`.

## Kontaktskjema

| Del | Oppgave |
| --- | --- |
| `functions/submit-contact` | Offentlig. Sjekker Cloudflare Turnstile, lagrer meldingen og sender den på e-post. |
| `functions/retry-contact-alerts` | Sender e-poster som feilet første gang. Trenger ingen billett, se kommentaren i filen. |
| `functions/_shared/contact.ts` | Grensene for feltene, rekkefølgen og innholdet i e-posten. |
| `migrations/*_contact*.sql` | Tabellen `contact_messages` og tidsplanene. |

Meldingen lagres før e-posten sendes, så den går ikke tapt om e-posttjenesten er nede. Nytt forsøk skjer
10 til 13 minutter senere, til e-posten er sendt. E-posten går fra `varsling@bjorli.no` til `skisenter@bjorli.no` via Resend, og
et svar går rett til avsenderen. Meldinger slettes 12 måneder etter at e-posten er sendt.

## Oppsett

Trinn 1, 2, 4 og 5 er gjort for «Bjorli website» 28.12.2026. Listen gjelder også et nytt prosjekt.

1. Opprett Supabase-prosjektet i en EU-region. Regionen kan ikke endres senere.
2. Kjør migrasjonene, og lagre prosjektadressen i SQL Editor:
   `select vault.create_secret('https://<prosjektref>.supabase.co', 'project_url');`
3. Legg inn `GOOGLE_WEATHER_API_KEY` under Edge Functions → Secrets. Begrens nøkkelen til Weather API i
   Google Cloud. Den skal aldri ligge i dette repoet, som er offentlig.
   Legg også inn `TURNSTILE_SECRET_KEY` (Cloudflare → Turnstile, samme widget som `VITE_TURNSTILE_SITE_KEY` i
   bygget) og `RESEND_API_KEY` (Resend → API keys, tilgangen «Sending access»).
4. Legg ut alle funksjonene med `verify_jwt = false` (se `supabase/config.toml`).
5. Sett `BACKEND_PROJECT_REF` i `src/lib/backend/config.ts`. Bygget stopper til dette er gjort.

## Kontroll og feilsøking (SQL Editor)

```sql
select private.request_weather_refresh();  -- hent nå
select kind, fetched_at, expires_at, error_count, last_error from weather_snapshot;
select private.request_webcam_refresh();   -- sjekk webkamera nå
select cam, captured_at, image_url from webcam_image;
select checked_at, last_error, last_checks from webcam_job;  -- hvorfor et bilde ble avvist
select created_at, alert_attempts, alert_error from contact_messages where alerted_at is null;  -- usendte e-poster
select status_code, content, created from net._http_response order by created desc limit 5;
```

`weather_upstream_403` betyr at Google avviser nøkkelen (feil nøkkel, begrensning eller fakturering).
Svarer `submit-contact` med `turnstile-unavailable`, er `TURNSTILE_SECRET_KEY` feil. `resend_401` eller `resend_403` i
`alert_error` betyr at Resend avviser nøkkelen eller at domenet ikke er godkjent der.

## Når flere funksjoner flyttes hit

Nye Supabase-prosjekter bruker `SUPABASE_SECRET_KEYS` og ikke `SUPABASE_SERVICE_ROLE_KEY`. Bruk
`functions/_shared/db.ts`. `ai-event-assist` og `auth-email-hook` bruker i tillegg Lovables egne tjenester
(`LOVABLE_API_KEY`) og må skrives om.
