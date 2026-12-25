create or replace function public.ops_overview()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare result jsonb;
begin
 if coalesce(auth.jwt()->'app_metadata'->>'role','') <> 'admin' then
  raise exception 'admin access required' using errcode = '42501';
 end if;
 select jsonb_build_object(
  'users',jsonb_build_object('total',(select count(*) from auth.users),'active_24h',(select count(*) from auth.users where last_sign_in_at>=now()-interval '24 hours'),'active_7d',(select count(*) from auth.users where last_sign_in_at>=now()-interval '7 days'),'signups_30d',(select count(*) from auth.users where created_at>=now()-interval '30 days')),
  'connections',jsonb_build_object('total',(select count(*) from public.exchange_connections where status<>'disconnected'),'active',(select count(*) from public.exchange_connections where status='active'),'error',(select count(*) from public.exchange_connections where status='error'),'stale_5m',(select count(*) from public.exchange_connections where status='active' and (last_synced_at is null or last_synced_at<now()-interval '5 minutes'))),
  'sync',jsonb_build_object('queued',(select count(*) from public.sync_jobs where status='queued'),'running',(select count(*) from public.sync_jobs where status='running'),'succeeded_24h',(select count(*) from public.sync_jobs where status='succeeded' and finished_at>=now()-interval '24 hours'),'failed_24h',(select count(*) from public.sync_jobs where status='failed' and finished_at>=now()-interval '24 hours')),
  'requests_24h',(select count(*) from public.ops_events where occurred_at>=now()-interval '24 hours' and event_name='exchange_api_request'),
  'page_views_24h',(select count(*) from public.ops_events where occurred_at>=now()-interval '24 hours' and event_name='page_view'),
  'errors_24h',(select count(*) from public.ops_events where occurred_at>=now()-interval '24 hours' and event_name='exchange_api_request' and (status_code is null or status_code>=500 or ((details->>'ret_code') is not null and details->>'ret_code'<>'0'))),
  'p95_latency_ms_24h',(select coalesce(percentile_cont(0.95) within group(order by duration_ms),0)::integer from public.ops_events where occurred_at>=now()-interval '24 hours' and event_name='exchange_api_request' and duration_ms is not null),
  'api_usage_by_user',coalesce((select jsonb_agg(jsonb_build_object('user_id',x.actor_user_id,'requests',x.request_count) order by x.request_count desc) from (select actor_user_id,count(*) request_count from public.ops_events where occurred_at>=now()-interval '24 hours' and event_name='exchange_api_request' group by actor_user_id order by request_count desc limit 20) x),'[]'::jsonb),
  'api_usage_by_exchange',coalesce((select jsonb_agg(jsonb_build_object('exchange',x.exchange,'requests',x.request_count) order by x.request_count desc) from (select details->>'exchange' exchange,count(*) request_count from public.ops_events where occurred_at>=now()-interval '24 hours' and event_name='exchange_api_request' group by details->>'exchange' order by request_count desc) x),'[]'::jsonb),
  'database_size_bytes',pg_catalog.pg_database_size(current_database()),
  'active_db_connections',(select count(*) from pg_catalog.pg_stat_activity where datname=current_database() and state<>'idle'),
  'open_alerts',(select count(*) from public.ops_alerts where acknowledged_at is null)
 ) into result;
 return result;
end;
$$;
