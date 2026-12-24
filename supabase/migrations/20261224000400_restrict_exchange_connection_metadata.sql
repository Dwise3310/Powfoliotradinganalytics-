-- Do not expose the Vault secret reference or pagination cursor through PostgREST.
revoke select on public.exchange_connections from authenticated;
grant select (id,user_id,exchange,label,status,permissions_verified,last_synced_at,last_error_code,created_at,updated_at,api_key_last_four,verified_at) on public.exchange_connections to authenticated;
create or replace function public.store_bybit_connection(p_user_id uuid,p_api_key text,p_api_secret text,p_label text default 'Bybit account')
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_secret_id uuid; v_connection_id uuid;
begin
 if p_user_id is null or p_api_key is null or length(p_api_key)<8 or p_api_secret is null or length(p_api_secret)<16 then raise exception 'invalid_credentials' using errcode='22023'; end if;
 v_secret_id:=vault.create_secret(jsonb_build_object('api_key',p_api_key,'api_secret',p_api_secret)::text,'bybit_'||p_user_id::text||'_'||gen_random_uuid()::text,'Encrypted read-only Bybit API credentials');
 insert into public.exchange_connections(user_id,exchange,label,status,permissions_verified,vault_secret_id,api_key_last_four,verified_at)
 values(p_user_id,'bybit',coalesce(nullif(trim(p_label),''),'Bybit account'),'active',false,v_secret_id,right(p_api_key,4),now()) returning id into v_connection_id;
 return v_connection_id;
end; $$;