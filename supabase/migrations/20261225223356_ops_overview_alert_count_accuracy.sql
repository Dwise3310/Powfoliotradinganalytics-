create or replace function public.ops_overview()
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare result jsonb;
begin
 if coalesce(auth.jwt()->'app_metadata'->>'role','')<>'admin' then raise exception 'admin access required' using errcode='42501'; end if;
 select jsonb_build_object(
  'users',jsonb_build_object('total',(select count(*) from auth.users),'active_24h',(select count(*) from auth.users where last_sign_in_at>=now()-interval '24 hours'),'active_7d',(select count(*) from auth.users where last_sign_in_at>=now()-interval '7 days'),'signups_30d',(select count(*) from auth.users where created_at>=now()-interval '30 days')),
  'connections',jsonb_build_object('total',(select count(*) from public.exchange_connections where status<>'disconnected'),'active',(select count(*) from public.exchange_connections where status='active'),'error',(select count(*) from public.exchange_connections where status='error'),'stale_5m',(select count(*) from public.exchange_connections where status='active' and (last_synced_at is null or last_synced_at<now()-interval '5 minutes'))),
  'sync',jsonb_build_object('queued',(select count(*) from public.sync_jobs where status='queued'),'running',(select count(*) from public.sync_jobs where status='running'),'succeeded_24h',(select count(*) from public.sync_jobs where status='succeeded' and finished_at>=now()-interval '24 hours'),'failed_24h',(select count(*) from public.sync_jobs where status='failed' and finished_at>=now()-interval '24 hours')),
  'requests_24h',(select count(*) from public.ops_events where occurred_at>=now()-interval '24 hours' and event_name='exchange_api_request'),
  'errors_24h',(select count(*) from public.ops_events where occurred_at>=now()-interval '24 hours' and event_name='exchange_api_request' and (status_code is null or status_code>=400 or ((details->>'ret_code') is not null and details->>'ret_code'<>'0'))),
  'p95_latency_ms_24h',(select coalesce(percentile_cont(0.95) within group(order by duration_ms),0)::integer from public.ops_events where occurred_at>=now()-interval '24 hours' and event_name='exchange_api_request' and duration_ms is not null),
  'api_usage_by_user',coalesce((select jsonb_agg(jsonb_build_object('user_id',x.actor_user_id,'requests',x.request_count) order by x.request_count desc) from (select actor_user_id,count(*) request_count from public.ops_events where occurred_at>=now()-interval '24 hours' and event_name='exchange_api_request' group by actor_user_id order by request_count desc limit 20) x),'[]'::jsonb),
  'api_usage_by_exchange',coalesce((select jsonb_agg(jsonb_build_object('exchange',x.exchange,'requests',x.request_count) order by x.request_count desc) from (select details->>'exchange' exchange,count(*) request_count from public.ops_events where occurred_at>=now()-interval '24 hours' and event_name='exchange_api_request' group by details->>'exchange' order by request_count desc) x),'[]'::jsonb),
  'database_size_bytes',pg_catalog.pg_database_size(current_database()),
  'storage_object_count',(select count(*) from storage.objects),
  'storage_size_bytes',(select coalesce(sum(case when (metadata->>'size') ~ '^[0-9]+$' then (metadata->>'size')::bigint else 0 end),0) from storage.objects),
  'active_db_connections',(select count(*) from pg_catalog.pg_stat_activity where datname=current_database() and state<>'idle'),
  'total_db_connections',(select count(*) from pg_catalog.pg_stat_activity where datname=current_database()),
  'max_db_connections',(select setting::integer from pg_catalog.pg_settings where name='max_connections'),
  'slow_query_count',(select count(*) from extensions.pg_stat_statements where dbid=(select oid from pg_catalog.pg_database where datname=current_database()) and mean_exec_time>=100),
  'slow_queries',coalesce((select jsonb_agg(jsonb_build_object('query_id',x.queryid::text,'calls',x.calls,'mean_ms',round(x.mean_exec_time::numeric,1),'max_ms',round(x.max_exec_time::numeric,1),'total_ms',round(x.total_exec_time::numeric,1)) order by x.mean_exec_time desc) from (select queryid,calls,mean_exec_time,max_exec_time,total_exec_time from extensions.pg_stat_statements where dbid=(select oid from pg_catalog.pg_database where datname=current_database()) order by mean_exec_time desc limit 10) x),'[]'::jsonb),
  'open_alerts',(select count(*) from public.ops_alerts where resolved_at is null),
  'critical_alerts',(select count(*) from public.ops_alerts where resolved_at is null and severity='critical'),
  'warning_alerts',(select count(*) from public.ops_alerts where resolved_at is null and severity='warning'),
  'resolved_alerts_24h',(select count(*) from public.ops_alerts where resolved_at>=now()-interval '24 hours')
 ) into result;
 return result;
end;
$$;
