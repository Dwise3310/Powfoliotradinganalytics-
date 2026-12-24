create or replace function public.get_fee_funding_totals()
returns jsonb language sql stable security invoker set search_path = ''
as $$
 with fees as (
  select coalesce(e.fee_currency,'UNKNOWN') as currency,sum(e.fee)::numeric as amount
  from public.executions e where e.user_id=(select auth.uid()) and e.fee is not null
  group by coalesce(e.fee_currency,'UNKNOWN')
 ), funding as (
  select coalesce(f.currency,'UNKNOWN') as currency,sum(f.funding_amount)::numeric as amount
  from public.funding_payments f where f.user_id=(select auth.uid())
  group by coalesce(f.currency,'UNKNOWN')
 )
 select jsonb_build_object(
  'fees',coalesce((select jsonb_agg(jsonb_build_object('currency',currency,'amount',amount) order by currency) from fees),'[]'::jsonb),
  'funding',coalesce((select jsonb_agg(jsonb_build_object('currency',currency,'amount',amount) order by currency) from funding),'[]'::jsonb)
 );
$$;
revoke all on function public.get_fee_funding_totals() from public,anon;
grant execute on function public.get_fee_funding_totals() to authenticated;
