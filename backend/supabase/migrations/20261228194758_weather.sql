-- Weather for bjorli.no: stored Google forecast plus the job that refreshes it.
-- Needs one Vault secret, created once per project (see backend/README.md):
--   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create schema if not exists private;

create table public.weather_snapshot (
  kind text primary key check (kind in ('hourly', 'daily')),
  payload jsonb,
  fetched_at timestamptz,
  expires_at timestamptz,
  error_count integer not null default 0,
  last_error text,
  locked_at timestamptz,
  updated_at timestamptz not null default now()
);
insert into public.weather_snapshot (kind) values ('hourly'), ('daily');

-- One row, holding the ticket for the latest scheduled call.
create table public.weather_refresh_ticket (
  id boolean primary key default true check (id),
  token uuid not null default gen_random_uuid(),
  created_at timestamptz not null default to_timestamp(0)
);
insert into public.weather_refresh_ticket (id) values (true);

-- Only the server functions touch these tables. No policies means no access for
-- anon and authenticated, also if a grant is added by mistake later.
alter table public.weather_snapshot enable row level security;
alter table public.weather_refresh_ticket enable row level security;
revoke all on public.weather_snapshot, public.weather_refresh_ticket from anon, authenticated;
grant select, update on public.weather_snapshot, public.weather_refresh_ticket to service_role;

-- Takes the row lock when data is old enough, so overlapping calls give one
-- Google request. A lock left behind by a crashed call expires after 5 minutes.
create function public.claim_weather_refresh(p_kind text, p_min_age interval) returns boolean
language sql
set search_path = ''
as $$
  with claimed as (
    update public.weather_snapshot set locked_at = now()
    where kind = p_kind
      and (fetched_at is null or fetched_at < now() - p_min_age)
      and (locked_at is null or locked_at < now() - interval '5 minutes')
    returning 1
  )
  select exists (select 1 from claimed);
$$;
revoke all on function public.claim_weather_refresh(text, interval) from public, anon, authenticated;
grant execute on function public.claim_weather_refresh(text, interval) to service_role;

-- Issues a one-time ticket and calls refresh-weather with it. No long-lived key
-- is sent, because pg_net stores request headers in a readable queue.
create function private.request_weather_refresh() returns bigint
language plpgsql
set search_path = ''
as $$
declare
  base_url text;
  ticket uuid := gen_random_uuid();
begin
  select decrypted_secret into base_url
  from vault.decrypted_secrets where name = 'project_url';
  if base_url is null then
    raise exception 'Vault secret "project_url" is missing';
  end if;

  update public.weather_refresh_ticket set token = ticket, created_at = now() where id;

  return net.http_post(
    url := base_url || '/functions/v1/refresh-weather',
    body := '{}'::jsonb,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-weather-refresh-token', ticket::text
    ),
    timeout_milliseconds := 30000
  );
end;
$$;
revoke all on function private.request_weather_refresh() from public;

select cron.schedule('refresh-weather', '*/10 * * * *', 'select private.request_weather_refresh()');

-- pg_cron never trims its own log.
select cron.schedule(
  'trim-cron-log', '17 3 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '14 days'$$
);
