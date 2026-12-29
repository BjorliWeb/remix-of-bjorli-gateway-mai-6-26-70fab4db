-- Messages from the contact form, and the e-mail alert for each of them.
-- Uses the Vault secret "project_url" and the extensions from the weather migration.

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) between 3 and 255),
  phone text check (char_length(phone) <= 30),
  message text not null check (char_length(message) between 1 and 2000),
  alerted_at timestamptz,
  alert_attempts integer not null default 0,
  alert_attempted_at timestamptz,
  alert_error text
);
create index contact_messages_unsent on public.contact_messages (created_at) where alerted_at is null;

-- Personal data. Only the server functions touch this table. No policies means no
-- access for anon and authenticated, also if a grant is added by mistake later.
alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from anon, authenticated;
grant select, insert, update on public.contact_messages to service_role;

-- Reserves messages that still need an alert, so two calls never send the same one.
-- A failed message is ready again after 10 minutes.
create function public.claim_contact_alerts(p_id uuid default null) returns setof public.contact_messages
language sql
set search_path = ''
as $$
  update public.contact_messages
  set alert_attempted_at = now(), alert_attempts = alert_attempts + 1
  where id in (
    select id from public.contact_messages
    where alerted_at is null
      and (alert_attempted_at is null or alert_attempted_at < now() - interval '10 minutes')
      and (p_id is null or id = p_id)
    order by created_at
    limit 20
    for update skip locked
  )
  returning *;
$$;
revoke all on function public.claim_contact_alerts(uuid) from public, anon, authenticated;
grant execute on function public.claim_contact_alerts(uuid) to service_role;

-- Calls retry-contact-alerts only when a message is waiting.
create function private.retry_contact_alerts() returns bigint
language plpgsql
set search_path = ''
as $$
declare
  base_url text;
begin
  if not exists (
    select 1 from public.contact_messages
    where alerted_at is null
      and created_at < now() - interval '2 minutes'
      and (alert_attempted_at is null or alert_attempted_at < now() - interval '10 minutes')
  ) then
    return null;
  end if;

  select decrypted_secret into base_url
  from vault.decrypted_secrets where name = 'project_url';
  if base_url is null then
    raise exception 'Vault secret "project_url" is missing';
  end if;

  return net.http_post(
    url := base_url || '/functions/v1/retry-contact-alerts',
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
end;
$$;
revoke all on function private.retry_contact_alerts() from public;

select cron.schedule('retry-contact-alerts', '3-59/10 * * * *', 'select private.retry_contact_alerts()');

-- The message has reached the mailbox long ago. One that was never sent is kept.
select cron.schedule(
  'delete-old-contact-messages',
  '41 3 * * *',
  $$delete from public.contact_messages where alerted_at < now() - interval '12 months'$$
);
