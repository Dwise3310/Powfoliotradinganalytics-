-- Restore trusted server-side Edge Function access after client access was narrowed.
-- service_role is used only by authenticated Edge Functions; browser roles remain restricted.
grant select, insert, update, delete on table public.exchange_connections to service_role;
grant select, insert, update, delete on table public.executions to service_role;
grant select, insert, update, delete on table public.exchange_orders to service_role;
grant select, insert, update, delete on table public.position_snapshots to service_role;
