-- Minimal owner-scoped trading journal foundation.
-- API credentials are intentionally not stored in this schema.
create extension if not exists pgcrypto with schema extensions;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  timezone text not null default 'Africa/Lagos',
  reporting_day_start time not null default '01:00',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.exchange_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exchange text not null check (exchange in ('bybit','binance','okx','hyperliquid')),
  label text not null default 'Primary account',
  status text not null default 'pending' check (status in ('pending','active','syncing','error','disconnected')),
  permissions_verified boolean not null default false,
  last_synced_at timestamptz,
  last_error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.sync_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  connection_id uuid not null references public.exchange_connections(id) on delete cascade,
  job_type text not null check (job_type in ('initial','incremental','reconcile','backfill')),
  status text not null default 'queued' check (status in ('queued','running','succeeded','failed','cancelled')),
  cursor jsonb not null default '{}'::jsonb,
  records_processed bigint not null default 0 check (records_processed >= 0),
  error_code text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

create index exchange_connections_user_created_idx on public.exchange_connections(user_id, created_at desc);
create index sync_jobs_user_created_idx on public.sync_jobs(user_id, created_at desc);
create index sync_jobs_connection_status_idx on public.sync_jobs(connection_id, status, created_at desc);

alter table public.profiles enable row level security;
alter table public.exchange_connections enable row level security;
alter table public.sync_jobs enable row level security;

revoke all on public.profiles, public.exchange_connections, public.sync_jobs from anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select on public.exchange_connections to authenticated;
grant select on public.sync_jobs to authenticated;

create policy "Profiles are owned by the signed-in user"
  on public.profiles for all to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Exchange connections are visible to their owner"
  on public.exchange_connections for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can view their sync jobs"
  on public.sync_jobs for select to authenticated
  using ((select auth.uid()) = user_id);

create function public.set_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();

create trigger exchange_connections_set_updated_at before update on public.exchange_connections
for each row execute function public.set_updated_at();

create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

comment on table public.exchange_connections is
  'Metadata only. API credentials belong in encrypted server-side secret storage, never in this table.';
comment on table public.sync_jobs is
  'Sync metadata and checkpoints. Creation and updates are restricted to trusted server-side workers.';
