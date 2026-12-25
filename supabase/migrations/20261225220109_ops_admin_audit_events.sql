drop policy if exists "Ops admins can record alert acknowledgements" on public.ops_events;
create policy "Ops admins can record alert acknowledgements" on public.ops_events
for insert to authenticated
with check (
 actor_user_id=(select auth.uid())
 and event_name='alert_acknowledged'
 and (select auth.jwt()->'app_metadata'->>'role')='admin'
);
