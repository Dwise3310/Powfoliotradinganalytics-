create or replace function ops_private.evaluate_alerts()
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
 v_count integer:=0; v_conn record; v_job record; v_metric record;
 v_max_connections integer; v_active_connections integer; v_p95 integer;
begin
 for v_job in
  select j.id,j.connection_id,j.error_code,j.finished_at from public.sync_jobs j
  where j.status='failed' and j.finished_at>=now()-interval '24 hours'
   and not exists(select 1 from public.sync_jobs ok where ok.connection_id=j.connection_id and ok.status='succeeded' and ok.finished_at>j.finished_at)
 loop
  perform ops_private.raise_alert('SYNC_JOB_FAILED','critical','A sync job failed. Error: '||coalesce(v_job.error_code,'not provided'),'sync_monitor',v_job.id::text,
   jsonb_build_object('job_id',v_job.id,'connection_id',v_job.connection_id,'error_code',v_job.error_code),1);
  v_count:=v_count+1;
 end loop;
 for v_conn in select c.id,c.exchange,c.environment,c.last_error_code from public.exchange_connections c where c.status='error'
 loop
  perform ops_private.raise_alert('EXCHANGE_CONNECTION_ERROR','critical',initcap(v_conn.exchange)||' '||coalesce(v_conn.environment,'')||' connection is reporting an error: '||coalesce(v_conn.last_error_code,'unknown error'),
   'sync_monitor',v_conn.id::text,jsonb_build_object('connection_id',v_conn.id,'exchange',v_conn.exchange,'environment',v_conn.environment,'error_code',v_conn.last_error_code),1);
  v_count:=v_count+1;
 end loop;
 for v_conn in
  select c.id,c.exchange,c.environment,greatest(0,round(extract(epoch from now()-coalesce(c.last_synced_at,c.created_at))))::integer age_seconds
  from public.exchange_connections c where c.status='active' and coalesce(c.last_synced_at,c.created_at)<now()-interval '3 minutes'
 loop
  perform ops_private.raise_alert('CONNECTION_SYNC_STALE','warning',initcap(v_conn.exchange)||' '||coalesce(v_conn.environment,'')||' reconciliation is stale ('||v_conn.age_seconds::text||' seconds since last successful sync).',
   'sync_monitor',v_conn.id::text,jsonb_build_object('connection_id',v_conn.id,'exchange',v_conn.exchange,'environment',v_conn.environment,'age_seconds',v_conn.age_seconds,'threshold_seconds',180),1);
  v_count:=v_count+1;
 end loop;
 for v_metric in
  select e.details->>'connection_id' connection_id,e.details->>'exchange' exchange,count(*)::integer event_count,max(e.occurred_at) last_event
  from public.ops_events e where e.event_name='exchange_api_request' and e.occurred_at>=now()-interval '5 minutes'
   and (e.status_code=429 or e.details->>'ret_code'='10006')
  group by e.details->>'connection_id',e.details->>'exchange'
 loop
  perform ops_private.raise_alert('EXCHANGE_RATE_LIMIT',case when v_metric.event_count>=5 then 'critical' else 'warning' end,
   coalesce(initcap(v_metric.exchange),'Exchange')||' rate limiting detected: '||v_metric.event_count::text||' responses in the last five minutes.',
   'api_monitor',coalesce(v_metric.connection_id,'unknown'),jsonb_build_object('connection_id',v_metric.connection_id,'exchange',v_metric.exchange,'event_count',v_metric.event_count,'last_event_at',v_metric.last_event),v_metric.event_count);
  v_count:=v_count+1;
 end loop;
 for v_metric in
  select e.actor_user_id::text actor_user_id,coalesce(e.details->>'environment','unknown') environment,count(*)::integer event_count,max(e.occurred_at) last_event
  from public.ops_events e
  where e.event_name='exchange_connection_attempt' and e.status_code>=400 and e.occurred_at>=now()-interval '10 minutes'
  group by e.actor_user_id,e.details->>'environment'
  having count(*)>=3
 loop
  perform ops_private.raise_alert('EXCHANGE_CONNECTION_FAILURE_BURST',case when v_metric.event_count>=5 then 'critical' else 'warning' end,
   'Repeated Bybit connection attempts failed: '||v_metric.event_count::text||' failures in ten minutes.',
   'connection_monitor',coalesce(v_metric.actor_user_id,'unknown')||':'||v_metric.environment,
   jsonb_build_object('actor_user_id',v_metric.actor_user_id,'environment',v_metric.environment,'event_count',v_metric.event_count,'last_event_at',v_metric.last_event),v_metric.event_count);
  v_count:=v_count+1;
 end loop;
 for v_metric in
  select e.details->>'connection_id' connection_id,e.details->>'exchange' exchange,count(*)::integer event_count,max(e.occurred_at) last_event
  from public.ops_events e where e.event_name='exchange_api_request' and e.occurred_at>=now()-interval '5 minutes'
   and (e.status_code is null or e.status_code>=400 or (e.details->>'ret_code' is not null and e.details->>'ret_code'<>'0'))
   and e.details->>'ret_code' is distinct from '10006'
  group by e.details->>'connection_id',e.details->>'exchange' having count(*)>=5
 loop
  perform ops_private.raise_alert('EXCHANGE_API_FAILURE_BURST','critical',coalesce(initcap(v_metric.exchange),'Exchange')||' API has '||v_metric.event_count::text||' failed requests in five minutes.',
   'api_monitor',coalesce(v_metric.connection_id,'unknown'),jsonb_build_object('connection_id',v_metric.connection_id,'exchange',v_metric.exchange,'event_count',v_metric.event_count,'last_event_at',v_metric.last_event),v_metric.event_count);
  v_count:=v_count+1;
 end loop;
 for v_metric in
  select e.actor_user_id::text actor_user_id,
         e.details->>'connection_id' connection_id,
         coalesce(e.details->>'environment','unknown') environment,
         count(*)::integer event_count,
         max(e.occurred_at) last_event
  from public.ops_events e
  where e.event_name='live_positions_request_failure'
    and e.route='/functions/v1/live-positions'
    and e.details->>'function_name'='live-positions'
    and e.occurred_at>=now()-interval '5 minutes'
  group by e.actor_user_id,e.details->>'connection_id',e.details->>'environment'
  having count(*)>=1
 loop
  perform ops_private.raise_alert(
   'LIVE_POSITIONS_REQUEST_FAILURE_BURST',
   case when v_metric.event_count>=5 then 'critical' else 'warning' end,
   'Live Positions browser-to-Edge Function requests failed after retries ('||v_metric.environment||'): '||v_metric.event_count::text||' failures in five minutes.',
   'client_monitor',
   coalesce(v_metric.connection_id,coalesce(v_metric.actor_user_id,'unknown')||':live-positions'),
   jsonb_build_object('actor_user_id',v_metric.actor_user_id,'connection_id',v_metric.connection_id,'environment',v_metric.environment,'event_count',v_metric.event_count,'last_event_at',v_metric.last_event,'failure_stage','browser_to_edge_function'),
   v_metric.event_count
  );
  v_count:=v_count+1;
 end loop;
 select coalesce(percentile_cont(0.95) within group(order by e.duration_ms),0)::integer into v_p95
 from public.ops_events e where e.event_name='exchange_api_request' and e.occurred_at>=now()-interval '5 minutes' and e.duration_ms is not null;
 if v_p95>1500 and (select count(*) from public.ops_events e where e.event_name='exchange_api_request' and e.occurred_at>=now()-interval '5 minutes' and e.duration_ms is not null)>=20 then
  perform ops_private.raise_alert('API_LATENCY_HIGH','warning','Exchange API p95 latency is '||v_p95::text||' ms over the last five minutes (threshold: 1500 ms).',
   'api_monitor','global',jsonb_build_object('p95_latency_ms',v_p95,'threshold_ms',1500),1);
  v_count:=v_count+1;
 end if;
 select setting::integer into v_max_connections from pg_catalog.pg_settings where name='max_connections';
 select count(*)::integer into v_active_connections from pg_catalog.pg_stat_activity where datname=current_database() and state<>'idle';
 if v_max_connections>0 and v_active_connections::numeric/v_max_connections>=0.8 then
  perform ops_private.raise_alert('DATABASE_CONNECTION_PRESSURE','critical','Active database connections have reached '||round(v_active_connections::numeric/v_max_connections*100)::text||'% of the configured maximum.',
   'infrastructure','database',jsonb_build_object('active_connections',v_active_connections,'max_connections',v_max_connections,'threshold_percent',80),1);
  v_count:=v_count+1;
 end if;
 update public.ops_alerts a set resolved_at=now(),last_seen_at=now()
 where a.resolved_at is null and a.code='CONNECTION_SYNC_STALE'
  and not exists(select 1 from public.exchange_connections c where c.id=(a.details->>'connection_id')::uuid and c.status='active' and coalesce(c.last_synced_at,c.created_at)<now()-interval '3 minutes');
 update public.ops_alerts a set resolved_at=now(),last_seen_at=now()
 where a.resolved_at is null and a.code='EXCHANGE_CONNECTION_ERROR'
  and not exists(select 1 from public.exchange_connections c where c.id=(a.details->>'connection_id')::uuid and c.status='error');
 update public.ops_alerts a set resolved_at=now(),last_seen_at=now()
 where a.resolved_at is null and a.code='SYNC_JOB_FAILED'
  and exists(select 1 from public.sync_jobs ok where ok.connection_id=(a.details->>'connection_id')::uuid and ok.status='succeeded'
   and ok.finished_at>(select j.finished_at from public.sync_jobs j where j.id=(a.details->>'job_id')::uuid));
 update public.ops_alerts a set resolved_at=now(),last_seen_at=now()
 where a.resolved_at is null and a.code='EXCHANGE_CONNECTION_FAILURE_BURST'
  and not exists(select 1 from public.ops_events e where e.event_name='exchange_connection_attempt' and e.status_code>=400
   and e.actor_user_id::text= a.details->>'actor_user_id' and coalesce(e.details->>'environment','unknown')=coalesce(a.details->>'environment','unknown')
   and e.occurred_at>=now()-interval '10 minutes');
 update public.ops_alerts a set resolved_at=now(),last_seen_at=now()
 where a.resolved_at is null and a.code in ('EXCHANGE_RATE_LIMIT','EXCHANGE_API_FAILURE_BURST') and a.last_seen_at<now()-interval '15 minutes';
 update public.ops_alerts a set resolved_at=now(),last_seen_at=now()
 where a.resolved_at is null and a.code='LIVE_POSITIONS_REQUEST_FAILURE_BURST'
  and not exists(
   select 1 from public.ops_events e
   where e.event_name='live_positions_request_failure'
    and e.route='/functions/v1/live-positions'
    and e.details->>'function_name'='live-positions'
    and coalesce(e.details->>'connection_id','')=coalesce(a.details->>'connection_id','')
    and e.occurred_at>=now()-interval '5 minutes'
  );
 update public.ops_alerts a set resolved_at=now(),last_seen_at=now()
 where a.resolved_at is null and a.code='API_LATENCY_HIGH'
  and (select coalesce(percentile_cont(0.95) within group(order by e.duration_ms),0) from public.ops_events e
       where e.event_name='exchange_api_request' and e.occurred_at>=now()-interval '5 minutes' and e.duration_ms is not null)<=1500;
 update public.ops_alerts a set resolved_at=now(),last_seen_at=now()
 where a.resolved_at is null and a.code='DATABASE_CONNECTION_PRESSURE'
  and v_max_connections>0 and v_active_connections::numeric/v_max_connections<0.7;
 return jsonb_build_object('evaluated_at',now(),'conditions_detected',v_count,'active_db_connections',v_active_connections,'max_db_connections',v_max_connections,'api_p95_ms_5m',v_p95);
end;
$$;
revoke all on function ops_private.evaluate_alerts() from public,anon,authenticated;
grant usage on schema ops_private to postgres;
grant execute on function ops_private.evaluate_alerts() to postgres;

do $$
begin
 if exists(select 1 from cron.job where jobname='ops-alert-evaluator') then
  perform cron.unschedule(jobid) from cron.job where jobname='ops-alert-evaluator';
 end if;
 perform cron.schedule('ops-alert-evaluator','* * * * *','select ops_private.evaluate_alerts();');
end $$;
