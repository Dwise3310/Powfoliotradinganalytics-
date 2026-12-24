-- Keep a live current-position cache separate from historical closed trades.
create table if not exists public.live_positions (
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
 position_value numeric,
 liquidation_price numeric,
 take_profit numeric,
 stop_loss numeric,
 updated_at_exchange timestamptz,
 last_seen_at timestamptz not null default now(),
 raw_payload jsonb not null default '{}'::jsonb,
 unique(connection_id,market_type,symbol,position_idx)
);
create index if not exists live_positions_user_idx on public.live_positions(user_id,last_seen_at desc);
alter table public.live_positions enable row level security;
create policy "Users can read own live positions" on public.live_positions for select to authenticated using ((select auth.uid())=user_id);
grant select on public.live_positions to authenticated;
grant select,insert,update,delete on public.live_positions to service_role;

-- Bybit's closedPnl is its final closed result after opening/closing fees and funding.
-- Keep funding transactions as a separate disclosure; never subtract those costs a second time.
create or replace function public.get_closed_trade_analytics(p_connection_id uuid default null)
returns jsonb language sql stable security invoker set search_path = ''
as $$
 with scoped as (
  select cp.*,
   (cp.closed_at at time zone 'Africa/Lagos' - interval '1 hour')::date as reporting_day,
   cp.closed_pnl as net_profit
  from public.closed_positions cp
  where cp.user_id=(select auth.uid())
    and (p_connection_id is null or cp.connection_id=p_connection_id)
 ), daily as (
  select reporting_day,sum(net_profit)::numeric as net_pnl,count(*)::bigint as closed_trades,
   count(*) filter(where net_profit>0)::bigint as wins,
   count(*) filter(where net_profit<0)::bigint as losses,
   sum(margin_used)::numeric as margin_used
  from scoped group by reporting_day order by reporting_day
 )
 select jsonb_build_object(
  'trade_count',(select count(*) from scoped),
  'wins',(select count(*) from scoped where net_profit>0),
  'losses',(select count(*) from scoped where net_profit<0),
  'gross_pnl',coalesce((select sum(closed_pnl+open_fee+close_fee) from scoped),0),
  'fees',coalesce((select sum(open_fee+close_fee) from scoped),0),
  'net_pnl',coalesce((select sum(net_profit) from scoped),0),
  'margin_used',coalesce((select sum(margin_used) from scoped),0),
  'daily',coalesce((select jsonb_agg(to_jsonb(daily) order by reporting_day) from daily),'[]'::jsonb),
  'trades',coalesce((select jsonb_agg(jsonb_build_object(
    'id',id,'connection_id',connection_id,'symbol',symbol,'side',side,'market_type',market_type,
    'qty',qty,'entry',avg_entry_price,'exit',avg_exit_price,'leverage',leverage,
    'closed_pnl',closed_pnl,'fees',open_fee+close_fee,'net_pnl',net_profit,
    'margin_used',margin_used,'roi_pct',case when margin_used>0 then net_profit/margin_used*100 else null end,
    'closed_at',closed_at,'reporting_day',reporting_day
   ) order by closed_at desc) from scoped),'[]'::jsonb)
 );
$$;
grant select,insert,update,delete on public.live_positions to service_role;
