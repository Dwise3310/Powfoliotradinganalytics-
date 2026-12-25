create or replace function public.ops_delete_user(p_user_id uuid,p_confirm_email text)
returns boolean language plpgsql security definer set search_path=''
as $$
declare target_email text;target_role text;secret_ids uuid[];
begin
 if coalesce(auth.jwt()->'app_metadata'->>'role','')<>'admin' then raise exception 'admin access required' using errcode='42501'; end if;
 if p_user_id is null or p_user_id=auth.uid() then raise exception 'cannot delete the current admin account'; end if;
 select u.email,coalesce(u.raw_app_meta_data->>'role','user') into target_email,target_role from auth.users u where u.id=p_user_id;
 if not found then return false; end if;
 if target_role='admin' then raise exception 'admin accounts cannot be deleted from this console'; end if;
 if target_email is null or lower(trim(coalesce(p_confirm_email,'')))<>lower(target_email) then raise exception 'confirmation email does not match'; end if;
 select coalesce(array_agg(c.vault_secret_id) filter(where c.vault_secret_id is not null),'{}'::uuid[]) into secret_ids from public.exchange_connections c where c.user_id=p_user_id;
 insert into public.ops_events(event_name,actor_user_id,details) values('user_deleted',auth.uid(),jsonb_build_object('target_user_id',p_user_id,'target_email',target_email));
 delete from public.ops_alerts a using public.exchange_connections c where c.user_id=p_user_id and a.details->>'connection_id'=c.id::text;
 delete from public.ops_events where actor_user_id=p_user_id;
 if cardinality(secret_ids)>0 then delete from vault.secrets where id=any(secret_ids); end if;
 delete from auth.users where id=p_user_id;
 return true;
end;
$$;
revoke all on function public.ops_delete_user(uuid,text) from public,anon;
grant execute on function public.ops_delete_user(uuid,text) to authenticated;
