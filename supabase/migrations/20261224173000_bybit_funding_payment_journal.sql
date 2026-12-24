create table if not exists public.funding_payments (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 connection_id uuid not null references public.exchange_connections(id) on delete cascade,
 exchange text not null default 'bybit',
 market_type text not null check (market_type in ('linear','inverse')),
 exchange_record_id text not null,
 symbol text,
 side text,
 currency text,
 funding_amount numeric not null default 0,
 trading_fee numeric,
 cash_flow numeric,
 transaction_type text,
 transaction_at timestamptz not null,
 raw_payload jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 unique(connection_id,market_type,exchange_record_id)
);
create index if not exists funding_payments_user_time_idx on public.funding_payments(user_id,transaction_at desc);
alter table public.funding_payments enable row level security;
create policy "Owners can read funding payments" on public.funding_payments for select to authenticated using ((select auth.uid())=user_id);
grant select on public.funding_payments to authenticated;
grant select,insert,update,delete on public.funding_payments to service_role;
