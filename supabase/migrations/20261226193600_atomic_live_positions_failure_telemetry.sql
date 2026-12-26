create or replace function public.record_live_positions_request_failure(
 p_user_id uuid,
 p_connection_id uuid,
 p_error_kind text,
 p_retry_count integer
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $function$
declare
 v_connection public.exchange_connections%rowtype;
 v_existing_id uuid;
 v_event_id uuid;
 v_error_kind text;
begin
 if p_user_id is null or p_connection_id is null then
  return jsonb_build_object('success',false,'error','invalid_input');
 end if;

 v_error_kind:=case
  when p_error_kind in ('FunctionsFetchError','network_error') then p_error_kind
  else 'network_error'
 end;

 -- A transaction-level lock makes the check + insert atomic across tabs and devices.
 -- Hash collisions only serialize unrelated connections; they do not affect correctness.
 perform pg_catalog.pg_advisory_xact_lock(
  pg_catalog.hashtextextended(p_user_id::text||':'||p_connection_id::text,0)
 );

 select c.* into v_connection
 from public.exchange_connections c
 where c.id=p_connection_id
   and c.user_id=p_user_id
   and c.exchange='bybit'
   and c.status<>'disconnected';

 if not found then
  return jsonb_build_object('success',false,'error','connection_not_found');
 end if;

 select e.id into v_existing_id
 from public.ops_events e
 where e.event_name='live_positions_request_failure'
   and e.actor_user_id=p_user_id
   and e.details->>'connection_id'=p_connection_id::text
   and e.occurred_at>=now()-interval '60 seconds'
 order by e.occurred_at desc
 limit 1;

 if v_existing_id is not null then
  return jsonb_build_object('success',true,'deduplicated',true);
 end if;

 insert into public.ops_events(
  event_name,actor_user_id,route,method,status_code,details
 ) values(
  'live_positions_request_failure',
  p_user_id,
  '/functions/v1/live-positions',
  'POST',
  null,
  jsonb_build_object(
   'component','LivePositions',
   'function_name','live-positions',
   'connection_id',v_connection.id,
   'exchange',v_connection.exchange,
   'environment',v_connection.environment,
   'error_kind',v_error_kind,
   'retry_count',least(greatest(coalesce(p_retry_count,1),1),5),
   'failure_stage','browser_to_edge_function'
  )
 ) returning id into v_event_id;

 return jsonb_build_object('success',true,'recorded',true,'event_id',v_event_id);
end;
$function$;

revoke all on function public.record_live_positions_request_failure(uuid,uuid,text,integer)
 from public,anon,authenticated;
grant execute on function public.record_live_positions_request_failure(uuid,uuid,text,integer)
 to service_role;
