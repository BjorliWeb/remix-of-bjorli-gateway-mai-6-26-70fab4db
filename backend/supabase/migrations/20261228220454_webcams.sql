-- Webcam 6 and 7 for bjorli.no: the approved images plus the job that finds them.
-- Uses the Vault secret "project_url" and the extensions from the weather migration.

create table public.webcam_image (
  cam smallint primary key check (cam in (6, 7)),
  frame_key text not null,
  image_url text not null,
  image_hash text not null,
  captured_at timestamptz not null,
  time_source text not null check (time_source in ('captured', 'fetched'))
);

-- One row: ticket for the latest scheduled call, progress and troubleshooting.
create table public.webcam_job (
  id boolean primary key default true check (id),
  ticket uuid not null default gen_random_uuid(),
  ticket_at timestamptz not null default to_timestamp(0),
  cursor_key text,
  checked_at timestamptz,
  last_checks jsonb,
  last_error text,
  error_count integer not null default 0
);
insert into public.webcam_job (id) values (true);

-- Only the server functions touch these tables. No policies means no access for
-- anon and authenticated, also if a grant is added by mistake later.
alter table public.webcam_image enable row level security;
alter table public.webcam_job enable row level security;
revoke all on public.webcam_image, public.webcam_job from anon, authenticated;
grant select, insert, update on public.webcam_image to service_role;
grant select, update on public.webcam_job to service_role;

-- Issues a one-time ticket and calls refresh-webcams with it. No long-lived key
-- is sent, because pg_net stores request headers in a readable queue.
create function private.request_webcam_refresh() returns bigint
language plpgsql
set search_path = ''
as $$
declare
  base_url text;
  new_ticket uuid := gen_random_uuid();
begin
  select decrypted_secret into base_url
  from vault.decrypted_secrets where name = 'project_url';
  if base_url is null then
    raise exception 'Vault secret "project_url" is missing';
  end if;

  update public.webcam_job set ticket = new_ticket, ticket_at = now() where id;

  return net.http_post(
    url := base_url || '/functions/v1/refresh-webcams',
    body := '{}'::jsonb,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-webcam-refresh-token', new_ticket::text
    ),
    timeout_milliseconds := 60000
  );
end;
$$;
revoke all on function private.request_webcam_refresh() from public;

select cron.schedule('refresh-webcams', '*/5 * * * *', 'select private.request_webcam_refresh()');
