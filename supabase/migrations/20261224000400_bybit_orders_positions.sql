create table if not exists public.exchange_orders (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 connection_id uuid not null references public.exchange_connections(id) on delete cascade,
 exchange text not null default 'bybit',
 market_type text not null check (market_type in ('spot','linear','inverse')),
 exchange_record_id text not null,
 symbol text,
 side text,
 order_type text,
 order_status text,
 price numeric,
 quantity numeric,
 filled_quantity numeric,
 average_price numeric,
 created_at_exchange timestamptz,
 updated_at_exchange timestamptz,
 raw_payload jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 unique(connection_id,market_type,exchange_record_id)
);
create index if not exists exchange_orders_user_created_idx on public.exchange_orders(user_id,created_at_exchange desc);
create table if not exists public.position_snapshots (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 connection_id uuid not null references public.exchange_connections(id) on delete cascade,
 exchange text not null default 'bybit',
 market_type text not null check (market_type in ('linear','inverse')),
 symbol text not null,
 position_idx integer not null default 0,
 side text,
 size numeric not null default 0,
 avg_price numeric,
 mark_price numeric,
 leverage numeric,
 unrealized_pnl numeric,
 realized_pnl numeric,
 position_value numeric,
 updated_at_exchange timestamptz,
 raw_payload jsonb not null default '{}'::jsonb,
 captured_at timestamptz not null default now(),
 unique(connection_id,market_type,symbol,position_idx)
);
create index if not exists position_snapshots_user_symbol_idx on public.position_snapshots(user_id,symbol);
alter table public.exchange_orders enable row level security;
alter table public.position_snapshots enable row level security;
create policy "Users can read own exchange orders" on public.exchange_orders for select to authenticated using ((select auth.uid())=user_id);
create policy "Users can read own position snapshots" on public.position_snapshots for select to authenticated using ((select auth.uid())=user_id);
revoke all on public.exchange_orders,public.position_snapshots from anon,authenticated;
grant select on public.exchange_orders,public.position_snapshots to authenticated;
