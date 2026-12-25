CREATE OR REPLACE FUNCTION public.get_closed_trade_analytics(p_connection_id uuid DEFAULT NULL::uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO ''
AS $function$
  WITH scoped AS (
    SELECT cp.*, (cp.closed_at AT TIME ZONE 'Africa/Lagos' - interval '1 hour')::date AS reporting_day,
      cp.closed_pnl AS net_profit
    FROM public.closed_positions cp
    WHERE cp.user_id = (SELECT auth.uid()) AND (p_connection_id IS NULL OR cp.connection_id = p_connection_id)
  ),
  daily AS (
    SELECT reporting_day, SUM(net_profit)::numeric AS net_pnl, COUNT(*)::bigint AS closed_trades,
      COUNT(*) FILTER (WHERE net_profit > 0)::bigint AS wins,
      COUNT(*) FILTER (WHERE net_profit < 0)::bigint AS losses, SUM(margin_used)::numeric AS margin_used
    FROM scoped GROUP BY reporting_day ORDER BY reporting_day
  )
  SELECT jsonb_build_object(
    'trade_count', (SELECT COUNT(*) FROM scoped),
    'wins', (SELECT COUNT(*) FROM scoped WHERE net_profit > 0),
    'losses', (SELECT COUNT(*) FROM scoped WHERE net_profit < 0),
    'gross_pnl', COALESCE((SELECT SUM(closed_pnl + open_fee + close_fee) FROM scoped), 0),
    'fees', COALESCE((SELECT SUM(open_fee + close_fee) FROM scoped), 0),
    'net_pnl', COALESCE((SELECT SUM(net_profit) FROM scoped), 0),
    'margin_used', COALESCE((SELECT SUM(margin_used) FROM scoped), 0),
    'daily', COALESCE((SELECT jsonb_agg(to_jsonb(daily) ORDER BY reporting_day) FROM daily), '[]'::jsonb),
    'trades', COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'id', id, 'connection_id', connection_id, 'symbol', symbol, 'side', side, 'market_type', market_type,
      'qty', qty, 'entry', avg_entry_price, 'exit', avg_exit_price, 'leverage', leverage,
      'closed_pnl', closed_pnl, 'fees', open_fee + close_fee, 'net_pnl', net_profit,
      'margin_used', margin_used, 'roi_pct', CASE WHEN margin_used > 0 THEN net_profit / margin_used * 100 ELSE NULL END,
      'opened_at', opened_at, 'closed_at', closed_at, 'reporting_day', reporting_day
    ) ORDER BY closed_at DESC) FROM scoped), '[]'::jsonb)
  );
$function$;

DROP FUNCTION IF EXISTS public.get_fee_funding_totals();
CREATE OR REPLACE FUNCTION public.get_fee_funding_totals(p_connection_id uuid DEFAULT NULL::uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO ''
AS $function$
  WITH fees AS (
    SELECT COALESCE(e.fee_currency, 'UNKNOWN') AS currency, SUM(e.fee)::numeric AS amount
    FROM public.executions e WHERE e.user_id = (SELECT auth.uid()) AND e.fee IS NOT NULL
      AND (p_connection_id IS NULL OR e.connection_id = p_connection_id)
    GROUP BY COALESCE(e.fee_currency, 'UNKNOWN')
  ),
  funding AS (
    SELECT COALESCE(f.currency, 'UNKNOWN') AS currency, SUM(f.funding_amount)::numeric AS amount
    FROM public.funding_payments f WHERE f.user_id = (SELECT auth.uid())
      AND (p_connection_id IS NULL OR f.connection_id = p_connection_id)
    GROUP BY COALESCE(f.currency, 'UNKNOWN')
  )
  SELECT jsonb_build_object(
    'fees', COALESCE((SELECT jsonb_agg(jsonb_build_object('currency', currency, 'amount', amount) ORDER BY currency) FROM fees), '[]'::jsonb),
    'funding', COALESCE((SELECT jsonb_agg(jsonb_build_object('currency', currency, 'amount', amount) ORDER BY currency) FROM funding), '[]'::jsonb)
  );
$function$;

CREATE OR REPLACE FUNCTION public.get_trading_volume_series(p_connection_id uuid DEFAULT NULL::uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO ''
AS $function$
  WITH volumes AS (
    SELECT e.connection_id, (e.executed_at AT TIME ZONE 'Africa/Lagos' - interval '1 hour')::date AS reporting_day,
      SUM(CASE WHEN e.market_type = 'inverse' THEN abs(e.quantity)
        ELSE COALESCE(NULLIF(e.raw_payload->>'execValue', '')::numeric, abs(e.quantity * e.price)) END)::numeric AS notional_volume,
      COUNT(*)::bigint AS fills
    FROM public.executions e WHERE e.user_id = (SELECT auth.uid())
      AND (p_connection_id IS NULL OR e.connection_id = p_connection_id)
    GROUP BY e.connection_id, (e.executed_at AT TIME ZONE 'Africa/Lagos' - interval '1 hour')::date
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object('connection_id', connection_id, 'reporting_day', reporting_day, 'volume', notional_volume, 'fills', fills) ORDER BY reporting_day), '[]'::jsonb)
  FROM volumes;
$function$;
