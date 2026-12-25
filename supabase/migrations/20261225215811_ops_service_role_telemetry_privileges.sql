grant select, insert, update, delete on public.ops_events to service_role;
grant select, insert, update, delete on public.ops_alerts to service_role;
grant select, insert, update, delete on public.sync_jobs to service_role;
drop policy if exists "Ops admins can read all sync jobs" on public.sync_jobs;
create policy "Ops admins can read all sync jobs" on public.sync_jobs
for select to authenticated
using ((select auth.jwt()->'app_metadata'->>'role') = 'admin');
drop policy if exists "Ops admins can read all exchange connections" on public.exchange_connections;
create policy "Ops admins can read all exchange connections" on public.exchange_connections
for select to authenticated
using ((select auth.jwt()->'app_metadata'->>'role') = 'admin');
