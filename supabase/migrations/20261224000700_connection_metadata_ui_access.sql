-- Restore safe metadata fields required by the dashboard and API management page.
revoke select on public.exchange_connections from authenticated;
grant select (id,user_id,exchange,label,status,permissions_verified,last_synced_at,last_error_code,created_at,updated_at,api_key_last_four,verified_at,environment) on public.exchange_connections to authenticated;
