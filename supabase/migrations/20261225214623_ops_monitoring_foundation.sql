create table if not exists public.ops_events (
  id uuid primary key default gen_random_uuid(),
  event_name text not null,
  actor_user_id uuid references auth.users(id) on delete set null,
  request_id text,
  route text,
  method text,
  status_code integer,
  duration_ms integer,
  occurred_at timestamptz not null default now(),
  details jsonb not null default '{}'::jsonb,
  constraint ops_events_status_code_check check (status_code is null or status_code between 100 and 599),
  constraint ops_events_duration_check check (duration_ms is null or duration_ms >= 0)
);
create index if not exists ops_events_occurred_at_idx on public.ops_events (occurred_at desc);
create index if not exists ops_events_actor_time_idx on public.ops_events (actor_user_id, occurred_at desc);
create index if not exists ops_events_name_time_idx on public.ops_events (event_name, occurred_at desc);
alter table public.ops_events enable row level security;
revoke all on public.ops_events from anon, authenticated;
grant select on public.ops_events to authenticated;
drop policy if exists "Ops admins can read operational events" on public.ops_events;
create policy "Ops admins can read operational events" on public.ops_events
for select to authenticated
using ((select auth.jwt()->'app_metadata'->>'role') = 'admin');

create table if not exists public.ops_alerts (
  id uuid primary key default gen_random_uuid(),
  severity text not null check (severity in ('info','warning','critical')),
  code text not null,
  message text not null,
  source text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  acknowledged_at timestamptz,
  acknowledged_by uuid references auth.users(id) on delete set null
);
create index if not exists ops_alerts_created_at_idx on public.ops_alerts (created_at desc);
create index if not exists ops_alerts_unacknowledged_idx on public.ops_alerts (created_at desc) where acknowledged_at is null;
alter table public.ops_alerts enable row level security;
revoke all on public.ops_alerts from anon, authenticated;
grant select, update on public.ops_alerts to authenticated;
drop policy if exists "Ops admins can read alerts" on public.ops_alerts;
create policy "Ops admins can read alerts" on public.ops_alerts
for select to authenticated
using ((select auth.jwt()->'app_metadata'->>'role') = 'admin');
drop policy if exists "Ops admins can acknowledge alerts" on public.ops_alerts;
create policy "Ops admins can acknowledge alerts" on public.ops_alerts
for update to authenticated
using ((select auth.jwt()->'app_metadata'->>'role') = 'admin')
with check ((select auth.jwt()->'app_metadata'->>'role') = 'admin');

create or replace function public.ops_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare result jsonb;
begin
  if coalesce(auth.jwt()->'app_metadata'->>'role','') <> 'admin' then
    raise exception 'admin access required' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'users', jsonb_build_object(
      'total', (select count(*) from auth.users),
      'active_24h', (select count(*) from auth.users where last_sign_in_at >= now() - interval '24 hours'),
      'active_7d', (select count(*) from auth.users where last_sign_in_at >= now() - interval '7 days'),
      'signups_30d', (select count(*) from auth.users where created_at >= now() - interval '30 days')
    ),
    'connections', jsonb_build_object(
      'total', (select count(*) from public.exchange_connections where status <> 'disconnected'),
      'active', (select count(*) from public.exchange_connections where status = 'active'),
      'error', (select count(*) from public.exchange_connections where status = 'error'),
      'stale_5m', (select count(*) from public.exchange_connections where status = 'active' and (last_synced_at is null or last_synced_at < now() - interval '5 minutes'))
    ),
    'sync', jsonb_build_object(
      'queued', (select count(*) from public.sync_jobs where status = 'queued'),
      'running', (select count(*) from public.sync_jobs where status = 'running'),
      'succeeded_24h', (select count(*) from public.sync_jobs where status = 'succeeded' and finished_at >= now() - interval '24 hours'),
      'failed_24h', (select count(*) from public.sync_jobs where status = 'failed' and finished_at >= now() - interval '24 hours')
    ),
    'requests_24h', (select count(*) from public.ops_events where occurred_at >= now() - interval '24 hours' and event_name = 'http_request'),
    'errors_24h', (select count(*) from public.ops_events where occurred_at >= now() - interval '24 hours' and (status_code >= 500 or event_name like '%error%')),
    'p95_latency_ms_24h', (select coalesce(percentile_cont(0.95) within group (order by duration_ms),0)::integer from public.ops_events where occurred_at >= now() - interval '24 hours' and event_name = 'http_request' and duration_ms is not null),
    'database_size_bytes', pg_catalog.pg_database_size(current_database()),
    'active_db_connections', (select count(*) from pg_catalog.pg_stat_activity where datname = current_database() and state <> 'idle'),
    'open_alerts', (select count(*) from public.ops_alerts where acknowledged_at is null)
  ) into result;
  return result;
end;
$$;
revoke all on function public.ops_overview() from public, anon;
grant execute on function public.ops_overview() to authenticated;
