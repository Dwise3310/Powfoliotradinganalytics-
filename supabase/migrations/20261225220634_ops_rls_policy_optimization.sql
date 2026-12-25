drop policy if exists "Ops admins can read operational events" on public.ops_events;
create policy "Ops admins can read operational events" on public.ops_events
for select to authenticated
using (((select auth.jwt())->'app_metadata'->>'role')='admin');
drop policy if exists "Ops admins can record alert acknowledgements" on public.ops_events;
create policy "Ops admins can record alert acknowledgements" on public.ops_events
for insert to authenticated
with check (actor_user_id=(select auth.uid()) and event_name='alert_acknowledged' and ((select auth.jwt())->'app_metadata'->>'role')='admin');
drop policy if exists "Ops admins can read alerts" on public.ops_alerts;
create policy "Ops admins can read alerts" on public.ops_alerts
for select to authenticated
using (((select auth.jwt())->'app_metadata'->>'role')='admin');
drop policy if exists "Ops admins can acknowledge alerts" on public.ops_alerts;
create policy "Ops admins can acknowledge alerts" on public.ops_alerts
for update to authenticated
using (((select auth.jwt())->'app_metadata'->>'role')='admin')
with check (((select auth.jwt())->'app_metadata'->>'role')='admin');
drop policy if exists "Exchange connections are visible to their owner" on public.exchange_connections;
drop policy if exists "Ops admins can read all exchange connections" on public.exchange_connections;
create policy "Owners and ops admins can read exchange connections" on public.exchange_connections
for select to authenticated
using (user_id=(select auth.uid()) or ((select auth.jwt())->'app_metadata'->>'role')='admin');
drop policy if exists "Users can view their sync jobs" on public.sync_jobs;
drop policy if exists "Ops admins can read all sync jobs" on public.sync_jobs;
create policy "Owners and ops admins can read sync jobs" on public.sync_jobs
for select to authenticated
using (user_id=(select auth.uid()) or ((select auth.jwt())->'app_metadata'->>'role')='admin');
