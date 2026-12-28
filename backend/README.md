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

## Oppsett

Trinn 1, 2, 4 og 5 er gjort for «Bjorli website» 28.12.2026. Listen gjelder også et nytt prosjekt.

1. Opprett Supabase-prosjektet i en EU-region. Regionen kan ikke endres senere.
2. Kjør migrasjonen, og lagre prosjektadressen i SQL Editor:
   `select vault.create_secret('https://<prosjektref>.supabase.co', 'project_url');`
3. Legg inn `GOOGLE_WEATHER_API_KEY` under Edge Functions → Secrets. Begrens nøkkelen til Weather API i
   Google Cloud. Den skal aldri ligge i dette repoet, som er offentlig.
4. Legg ut `get-weather` og `refresh-weather` med `verify_jwt = false` (se `supabase/config.toml`).
5. Sett `BACKEND_PROJECT_REF` i `src/lib/backend/config.ts`. Bygget stopper til dette er gjort.

## Kontroll og feilsøking (SQL Editor)

```sql
select private.request_weather_refresh();  -- hent nå
select kind, fetched_at, expires_at, error_count, last_error from weather_snapshot;
select status_code, content, created from net._http_response order by created desc limit 5;
```

`weather_upstream_403` betyr at Google avviser nøkkelen (feil nøkkel, begrensning eller fakturering).

## Når flere funksjoner flyttes hit

Nye Supabase-prosjekter bruker `SUPABASE_SECRET_KEYS` og ikke `SUPABASE_SERVICE_ROLE_KEY`. Bruk
`functions/_shared/db.ts`. `ai-event-assist` og `auth-email-hook` bruker i tillegg Lovables egne tjenester
(`LOVABLE_API_KEY`) og må skrives om.
