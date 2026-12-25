drop function if exists public.ops_list_users(text, integer);
create function public.ops_list_users(p_search text default null, p_limit integer default 50)
returns table (
  user_id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz,
  banned_until timestamptz, connection_count bigint, app_role text
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if coalesce(auth.jwt()->'app_metadata'->>'role','') <> 'admin' then
    raise exception 'admin access required' using errcode = '42501';
  end if;
  return query
  select u.id, u.email::text, u.created_at, u.last_sign_in_at, u.banned_until,
    (select count(*) from public.exchange_connections c where c.user_id=u.id and c.status <> 'disconnected'),
    coalesce(u.raw_app_meta_data->>'role','user')
  from auth.users u
  where p_search is null or u.email ilike '%' || p_search || '%' or u.id::text ilike '%' || p_search || '%'
  order by u.created_at desc limit least(greatest(coalesce(p_limit,50),1),100);
end;
$$;
revoke all on function public.ops_list_users(text,integer) from public, anon;
grant execute on function public.ops_list_users(text,integer) to authenticated;

create or replace function public.ops_set_user_suspension(p_user_id uuid, p_suspend boolean)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare target_role text;
begin
  if coalesce(auth.jwt()->'app_metadata'->>'role','') <> 'admin' then
    raise exception 'admin access required' using errcode = '42501';
  end if;
  if p_user_id is null or p_user_id = auth.uid() then
    raise exception 'cannot suspend the current admin account';
  end if;
  select coalesce(raw_app_meta_data->>'role','user') into target_role from auth.users where id=p_user_id;
  if not found then return false; end if;
  if target_role='admin' then raise exception 'admin accounts cannot be suspended from this console'; end if;
  update auth.users set banned_until = case when p_suspend then now() + interval '100 years' else null end where id=p_user_id;
  insert into public.ops_events(event_name,actor_user_id,details)
  values ('user_access_changed',auth.uid(),jsonb_build_object('target_user_id',p_user_id,'suspended',p_suspend));
  return true;
end;
$$;
revoke all on function public.ops_set_user_suspension(uuid,boolean) from public, anon;
grant execute on function public.ops_set_user_suspension(uuid,boolean) to authenticated;

grant insert on public.ops_events to authenticated;
create policy "Users can record own page activity" on public.ops_events
for insert to authenticated
with check (actor_user_id=(select auth.uid()) and event_name in ('page_view','client_error') and coalesce(duration_ms,0)<=60000);
