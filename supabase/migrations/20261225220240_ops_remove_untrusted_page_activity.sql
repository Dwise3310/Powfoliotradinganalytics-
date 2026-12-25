drop policy if exists "Users can record own page activity" on public.ops_events;
revoke insert on public.ops_events from authenticated;
