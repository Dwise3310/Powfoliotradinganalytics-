create or replace function public.get_trading_volume_series(p_connection_id uuid default null)
returns jsonb language sql stable security invoker set search_path = ''
as $$
 with volumes as (
  select e.connection_id,
   (e.executed_at at time zone 'Africa/Lagos' - interval '1 hour')::date as reporting_day,
   sum(case when e.market_type='inverse' then abs(e.quantity) else abs(e.quantity*e.price) end)::numeric as notional_volume,
   count(*)::bigint as fills
  from public.executions e
  where e.user_id=(select auth.uid())
    and (p_connection_id is null or e.connection_id=p_connection_id)
  group by e.connection_id,(e.executed_at at time zone 'Africa/Lagos' - interval '1 hour')::date
 )
 select coalesce(jsonb_agg(jsonb_build_object('connection_id',connection_id,'reporting_day',reporting_day,'volume',notional_volume,'fills',fills) order by reporting_day),'[]'::jsonb)
 from volumes;
$$;
revoke all on function public.get_trading_volume_series(uuid) from public,anon;
grant execute on function public.get_trading_volume_series(uuid) to authenticated;
