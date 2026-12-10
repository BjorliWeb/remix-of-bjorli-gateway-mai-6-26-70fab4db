-- PENDING (not applied). Webcam 7 = right lens of webcam.io P4dKmP.
-- Separate state table so webcam6_state is not altered. Service role only:
-- no anon/authenticated policies; public reads go through webcam6-image?cam=7.
create table public.webcam7_state (
  id boolean primary key default true check (id),
  cursor_key text,
  done_keys text[] not null default '{}',
  retry jsonb not null default '[]'::jsonb,
  current_key text,
  current_hash text,
  current_path text,
  current_captured_at timestamptz,
  current_time_source text check (current_time_source in ('captured','fetched')),
  previous_path text,
  last_checked_at timestamptz,
  last_result text,
  last_error text,
  approvals_total integer not null default 0,
  rejections_total integer not null default 0,
  errors_total integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.webcam7_state enable row level security;
revoke all on public.webcam7_state from anon, authenticated;
insert into public.webcam7_state (id) values (true);
create trigger update_webcam7_state_updated_at before update on public.webcam7_state
  for each row execute function public.update_updated_at_column();
-- Storage: reuse the existing private bucket "webcam6" under the prefix
-- "cam7/" (no new bucket, no public access). Nothing else changes.
