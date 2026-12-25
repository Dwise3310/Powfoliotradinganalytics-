alter table public.closed_positions
  add column if not exists public_pnl_visibility text not null default 'hidden'
  check (public_pnl_visibility in ('hidden','usdt','percentage','both'));
grant update (public_pnl_visibility) on public.closed_positions to authenticated;
drop policy if exists "Users can update own public PnL visibility" on public.closed_positions;
create policy "Users can update own public PnL visibility"
on public.closed_positions for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
