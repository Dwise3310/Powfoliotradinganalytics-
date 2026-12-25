create index if not exists ops_alerts_acknowledged_by_idx on public.ops_alerts (acknowledged_by) where acknowledged_by is not null;
