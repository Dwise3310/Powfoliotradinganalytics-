-- Stable, user-owned labels for multiple API connections and server-side rename.
create or replace function public.store_bybit_connection(
 p_user_id uuid,p_api_key text,p_api_secret text,p_label text default null,
 p_environment text default 'live',p_permissions_verified boolean default false
) returns uuid language plpgsql security definer set search_path='' as $$
declare v_secret_id uuid;v_connection_id uuid;v_base text;v_label text;v_count integer;
begin
 if p_user_id is null or p_api_key is null or length(p_api_key)<8 or p_api_secret is null or length(p_api_secret)<16 or p_environment not in ('live','demo') then raise exception 'invalid_connection_input' using errcode='22023';end if;
 v_base:=coalesce(nullif(trim(p_label),''),'Bybit');
 if nullif(trim(p_label),'') is null then
   select count(*)+1 into v_count from public.exchange_connections where user_id=p_user_id and exchange='bybit';
   v_label:=v_base||' '||v_count::text;
 else
   v_label:=v_base;
   if exists(select 1 from public.exchange_connections where user_id=p_user_id and exchange='bybit' and lower(label)=lower(v_label)) then
     select count(*)+1 into v_count from public.exchange_connections where user_id=p_user_id and exchange='bybit' and lower(label) like lower(v_base)||'%';
     v_label:=v_base||' ('||v_count::text||')';
   end if;
 end if;
 v_secret_id:=vault.create_secret(jsonb_build_object('api_key',p_api_key,'api_secret',p_api_secret)::text,'bybit_'||p_environment||'_'||p_user_id::text||'_'||gen_random_uuid()::text,'Encrypted read-only Bybit API credentials');
 insert into public.exchange_connections(user_id,exchange,label,status,permissions_verified,vault_secret_id,api_key_last_four,verified_at,environment)
 values(p_user_id,'bybit',v_label,'active',p_permissions_verified,v_secret_id,right(p_api_key,4),now(),p_environment) returning id into v_connection_id;
 return v_connection_id;
end;$$;
revoke all on function public.store_bybit_connection(uuid,text,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.store_bybit_connection(uuid,text,text,text,text,boolean) to service_role;
create or replace function public.rename_bybit_connection(p_connection_id uuid,p_user_id uuid,p_label text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if nullif(trim(p_label),'') is null or length(trim(p_label))>60 then raise exception 'invalid_label' using errcode='22023';end if;
 update public.exchange_connections set label=trim(p_label),updated_at=now()
 where id=p_connection_id and user_id=p_user_id and exchange='bybit';
 return found;
end;$$;
revoke all on function public.rename_bybit_connection(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.rename_bybit_connection(uuid,uuid,text) to service_role;
