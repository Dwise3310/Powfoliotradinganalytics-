do $$
declare d text;
begin
 d:=pg_get_functiondef('public.ops_overview()'::regprocedure);
 execute replace(d,'FUNCTION public.ops_overview(','FUNCTION ops_private.ops_overview(');
 d:=pg_get_functiondef('public.ops_list_users(text,integer)'::regprocedure);
 execute replace(d,'FUNCTION public.ops_list_users(','FUNCTION ops_private.ops_list_users(');
 d:=pg_get_functiondef('public.ops_set_user_suspension(uuid,boolean)'::regprocedure);
 execute replace(d,'FUNCTION public.ops_set_user_suspension(','FUNCTION ops_private.ops_set_user_suspension(');
 d:=pg_get_functiondef('public.ops_delete_user(uuid,text)'::regprocedure);
 execute replace(d,'FUNCTION public.ops_delete_user(','FUNCTION ops_private.ops_delete_user(');
end $$;

revoke all on function ops_private.ops_overview() from public,anon,authenticated;
revoke all on function ops_private.ops_list_users(text,integer) from public,anon,authenticated;
revoke all on function ops_private.ops_set_user_suspension(uuid,boolean) from public,anon,authenticated;
revoke all on function ops_private.ops_delete_user(uuid,text) from public,anon,authenticated;
grant usage on schema ops_private to authenticated;
grant execute on function ops_private.ops_overview() to authenticated;
grant execute on function ops_private.ops_list_users(text,integer) to authenticated;
grant execute on function ops_private.ops_set_user_suspension(uuid,boolean) to authenticated;
grant execute on function ops_private.ops_delete_user(uuid,text) to authenticated;

create or replace function public.ops_overview()
returns jsonb language sql stable security invoker set search_path=''
as $$ select ops_private.ops_overview(); $$;
create or replace function public.ops_list_users(p_search text default null,p_limit integer default 50)
returns table(user_id uuid,email text,created_at timestamptz,last_sign_in_at timestamptz,last_active_at timestamptz,banned_until timestamptz,connection_count bigint,app_role text)
language sql stable security invoker set search_path=''
as $$ select * from ops_private.ops_list_users(p_search,p_limit); $$;
create or replace function public.ops_set_user_suspension(p_user_id uuid,p_suspend boolean)
returns boolean language sql security invoker set search_path=''
as $$ select ops_private.ops_set_user_suspension(p_user_id,p_suspend); $$;
create or replace function public.ops_delete_user(p_user_id uuid,p_confirm_email text)
returns boolean language sql security invoker set search_path=''
as $$ select ops_private.ops_delete_user(p_user_id,p_confirm_email); $$;

revoke all on function public.ops_overview() from public,anon;
revoke all on function public.ops_list_users(text,integer) from public,anon;
revoke all on function public.ops_set_user_suspension(uuid,boolean) from public,anon;
revoke all on function public.ops_delete_user(uuid,text) from public,anon;
grant execute on function public.ops_overview() to authenticated;
grant execute on function public.ops_list_users(text,integer) to authenticated;
grant execute on function public.ops_set_user_suspension(uuid,boolean) to authenticated;
grant execute on function public.ops_delete_user(uuid,text) to authenticated;
