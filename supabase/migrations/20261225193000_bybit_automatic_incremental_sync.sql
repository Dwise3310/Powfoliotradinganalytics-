create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select vault.create_secret('https://ezpghaabibvvtytgmlsl.supabase.co','project_url')
where not exists (select 1 from vault.secrets where name='project_url');

select vault.create_secret(encode(gen_random_bytes(32),'hex'),'bybit_sync_cron_secret')
where not exists (select 1 from vault.secrets where name='bybit_sync_cron_secret');

create or replace function public.verify_bybit_sync_cron_secret(p_secret text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from vault.decrypted_secrets
    where name = 'bybit_sync_cron_secret'
      and decrypted_secret = p_secret
  );
$$;

revoke all on function public.verify_bybit_sync_cron_secret(text) from public, anon, authenticated;
grant execute on function public.verify_bybit_sync_cron_secret(text) to service_role;

select cron.unschedule(jobid) from cron.job where jobname='bybit-incremental-sync';

select cron.schedule(
  'bybit-incremental-sync',
  '*/5 * * * *',
  $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name='project_url') || '/functions/v1/sync-bybit',
      headers := jsonb_build_object(
        'Content-Type','application/json',
        'x-sync-secret',(select decrypted_secret from vault.decrypted_secrets where name='bybit_sync_cron_secret')
      ),
      body := jsonb_build_object('connectionId', c.id, 'incrementalOnly', true),
      timeout_milliseconds := 120000
    )
    from public.exchange_connections c
    where c.exchange='bybit'
      and c.status in ('active','error')
      and c.last_synced_at is not null
      and c.last_synced_at < now() - interval '4 minutes';
  $job$
);