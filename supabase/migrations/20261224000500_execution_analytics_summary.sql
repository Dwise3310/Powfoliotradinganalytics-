create or replace function public.get_execution_summary()
returns table(total_executions bigint,realized_pnl numeric,total_fees numeric)
language sql stable security invoker set search_path = ''
as $$
 select count(*)::bigint,coalesce(sum(realized_pnl),0)::numeric,coalesce(sum(fee),0)::numeric
 from public.executions where user_id=(select auth.uid());
$$;
revoke all on function public.get_execution_summary() from public,anon;
grant execute on function public.get_execution_summary() to authenticated;