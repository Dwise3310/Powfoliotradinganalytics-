-- Closed position history is the authoritative unit for win/loss and realized ROI analytics.
create table if not exists public.closed_positions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 connection_id uuid not null references public.exchange_connections(id) on delete cascade,
 exchange text not null default 'bybit',
 market_type text not null check (market_type in ('linear','inverse')),
 exchange_record_id text not null,
 symbol text not null,
 side text,
 qty numeric not null default 0,
 avg_entry_price numeric,
 avg_exit_price numeric,
 leverage numeric,
 closed_pnl numeric not null default 0,
 open_fee numeric not null default 0,
 close_fee numeric not null default 0,
 margin_used numeric,
 opened_at timestamptz,
 closed_at timestamptz not null,
 raw_payload jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 unique(connection_id,market_type,exchange_record_id)
);
create index if not exists closed_positions_user_closed_idx on public.closed_positions(user_id,closed_at desc);
create index if not exists closed_positions_connection_closed_idx on public.closed_positions(connection_id,closed_at desc);
alter table public.closed_positions enable row level security;
create policy "Users can read own closed positions" on public.closed_positions for select to authenticated using ((select auth.uid())=user_id);
grant select on public.closed_positions to authenticated;
grant select,insert,update,delete on public.closed_positions to service_role;

-- Explicit reporting day: 01:00 Africa/Lagos. Closed trades only; open P&L never enters these results.
create or replace function public.get_closed_trade_analytics(p_connection_id uuid default null)
returns jsonb
language sql stable security invoker set search_path = ''
as $$
 with scoped as (
  select cp.*,
   (cp.closed_at at time zone 'Africa/Lagos' - interval '1 hour')::date as reporting_day,
   (cp.closed_pnl - cp.open_fee - cp.close_fee) as net_profit
  from public.closed_positions cp
  where cp.user_id=(select auth.uid())
    and (p_connection_id is null or cp.connection_id=p_connection_id)
 ), daily as (
  select reporting_day,
   sum(net_profit)::numeric as net_pnl,
   sum(closed_pnl)::numeric as gross_pnl,
   sum(open_fee+close_fee)::numeric as fees,
   count(*)::bigint as closed_trades,
   count(*) filter(where net_profit>0)::bigint as wins,
   count(*) filter(where net_profit<0)::bigint as losses,
   sum(margin_used)::numeric as margin_used
  from scoped group by reporting_day order by reporting_day
 )
 select jsonb_build_object(
  'trade_count',(select count(*) from scoped),
  'wins',(select count(*) from scoped where net_profit>0),
  'losses',(select count(*) from scoped where net_profit<0),
  'gross_pnl',coalesce((select sum(closed_pnl) from scoped),0),
  'fees',coalesce((select sum(open_fee+close_fee) from scoped),0),
  'net_pnl',coalesce((select sum(net_profit) from scoped),0),
  'margin_used',coalesce((select sum(margin_used) from scoped),0),
  'daily',coalesce((select jsonb_agg(to_jsonb(daily) order by reporting_day) from daily),'[]'::jsonb),
  'trades',coalesce((select jsonb_agg(jsonb_build_object(
    'id',id,'connection_id',connection_id,'symbol',symbol,'side',side,'market_type',market_type,
    'qty',qty,'entry',avg_entry_price,'exit',avg_exit_price,'leverage',leverage,
    'gross_pnl',closed_pnl,'fees',open_fee+close_fee,'net_pnl',net_profit,
    'margin_used',margin_used,'closed_at',closed_at,'reporting_day',reporting_day
   ) order by closed_at desc) from scoped),'[]'::jsonb)
 );
$$;
revoke all on function public.get_closed_trade_analytics(uuid) from public,anon;
grant execute on function public.get_closed_trade_analytics(uuid) to authenticated;
