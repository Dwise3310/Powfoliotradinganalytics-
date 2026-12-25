alter table public.exchange_connections
  add column if not exists history_backfill_complete boolean not null default false;

update public.exchange_connections
set history_backfill_complete = true
where exchange='bybit'
  and environment='demo'
  and last_synced_at is not null;

select cron.unschedule(jobid)
from cron.job
where jobname='bybit-incremental-sync';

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
      body := jsonb_build_object('connectionId', c.id, 'incrementalOnly', c.history_backfill_complete),
      timeout_milliseconds := 120000
    )
    from public.exchange_connections c
    where c.exchange='bybit'
      and c.status in ('active','error')
      and c.last_synced_at is not null
      and c.last_synced_at < now() - interval '4 minutes';
  $job$
);