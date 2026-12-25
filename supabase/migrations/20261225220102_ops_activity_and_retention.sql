drop function if exists public.ops_list_users(text,integer);
create function public.ops_list_users(p_search text default null,p_limit integer default 50)
returns table (
 user_id uuid,email text,created_at timestamptz,last_sign_in_at timestamptz,last_active_at timestamptz,
 banned_until timestamptz,connection_count bigint,app_role text
)
language plpgsql stable security definer set search_path=''
as $$
begin
 if coalesce(auth.jwt()->'app_metadata'->>'role','')<>'admin' then
  raise exception 'admin access required' using errcode='42501';
 end if;
 return query
 select u.id,u.email::text,u.created_at,u.last_sign_in_at,
  coalesce((select max(e.occurred_at) from public.ops_events e where e.actor_user_id=u.id and e.event_name='page_view'),u.last_sign_in_at),
  u.banned_until,
  (select count(*) from public.exchange_connections c where c.user_id=u.id and c.status<>'disconnected'),
  coalesce(u.raw_app_meta_data->>'role','user')
 from auth.users u
 where p_search is null or u.email ilike '%'||p_search||'%' or u.id::text ilike '%'||p_search||'%'
 order by u.created_at desc limit least(greatest(coalesce(p_limit,50),1),100);
end;
$$;
revoke all on function public.ops_list_users(text,integer) from public,anon;
grant execute on function public.ops_list_users(text,integer) to authenticated;

select cron.unschedule(jobid) from cron.job where jobname='ops-retention-cleanup';
select cron.schedule('ops-retention-cleanup','0 3 * * *',
 $$delete from public.ops_events where occurred_at < now() - interval '30 days';
   delete from public.sync_jobs where created_at < now() - interval '90 days';
   delete from public.ops_alerts where acknowledged_at is not null and acknowledged_at < now() - interval '90 days';$$
);
