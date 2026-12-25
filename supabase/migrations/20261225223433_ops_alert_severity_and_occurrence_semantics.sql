create or replace function ops_private.raise_alert(
 p_code text,p_severity text,p_message text,p_source text,p_dedupe_key text,p_details jsonb,p_occurrences integer default 1
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_id uuid;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_code||':'||p_dedupe_key,0));
 select a.id into v_id from public.ops_alerts a
 where a.code=p_code and a.details->>'dedupe_key'=p_dedupe_key and a.resolved_at is null
 order by a.created_at desc limit 1 for update;
 if v_id is null then
  insert into public.ops_alerts(severity,code,message,source,details,last_seen_at,occurrences)
  values(p_severity,p_code,p_message,p_source,coalesce(p_details,'{}'::jsonb)||jsonb_build_object('dedupe_key',p_dedupe_key),now(),1)
  returning id into v_id;
 else
  update public.ops_alerts set severity=p_severity,message=p_message,source=p_source,
   details=coalesce(p_details,'{}'::jsonb)||jsonb_build_object('dedupe_key',p_dedupe_key),
   last_seen_at=now(),occurrences=public.ops_alerts.occurrences+1 where id=v_id;
 end if;
 return v_id;
end;
$$;
revoke all on function ops_private.raise_alert(text,text,text,text,text,jsonb,integer) from public,anon,authenticated;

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
 where a.resolved_at is null and a.code in ('EXCHANGE_RATE_LIMIT','EXCHANGE_API_FAILURE_BURST') and a.last_seen_at<now()-interval '15 minutes';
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
