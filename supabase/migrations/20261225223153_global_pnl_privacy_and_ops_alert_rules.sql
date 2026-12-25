alter table public.profiles add column if not exists hide_public_pnl boolean not null default true;
alter table public.ops_alerts
 add column if not exists resolved_at timestamptz,
 add column if not exists last_seen_at timestamptz,
 add column if not exists occurrences integer not null default 1;
update public.ops_alerts set last_seen_at=created_at where last_seen_at is null;
create index if not exists ops_alerts_open_created_idx on public.ops_alerts (resolved_at,acknowledged_at,created_at desc);
create schema if not exists ops_private;
revoke all on schema ops_private from public,anon,authenticated;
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
