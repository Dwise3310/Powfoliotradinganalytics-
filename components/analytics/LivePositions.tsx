"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
type Connection = { id: string; label: string; environment: string };
type Position = {
  connection_id: string;
  market_type: string;
  symbol: string;
  side: string;
  size: string;
  avg_price: string;
  mark_price: string;
  leverage: string;
  unrealized_pnl: string;
  position_value: string;
  liquidation_price: string;
  take_profit: string;
  stop_loss: string;
  updated_at_exchange: string | null;
};
type LivePositionsResponse = { positions?: Position[]; updatedAt?: string; message?: string; error?: string };
type Snapshot = {
  connectionId: string;
  label: string;
  environment: string;
  positions: Position[];
  updatedAt: string;
  error?: string;
};
const money = (v: string | number | null | undefined, currency: string, fxRate: number, digits = 2) => {
  if (v == null) return "—";
  const amount = Number(v) * fxRate;
  if (!Number.isFinite(amount)) return "—";
  if (currency === "USDT") return amount.toLocaleString("en-US", { maximumFractionDigits: digits }) + " USDT";
  return new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "code", maximumFractionDigits: digits }).format(amount);
};
export default function LivePositions({
  connections,
  currency,
  fxRate,
}: {
  connections: Connection[];
  currency: string;
  fxRate: number;
}) {
  const [items, setItems] = useState<Snapshot[]>([]);
  const [busy, setBusy] = useState(true);
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [lastPrices, setLastPrices] = useState<Record<string, string>>({});
  const [lastTickAt, setLastTickAt] = useState<number | null>(null);
  const [feedStatus, setFeedStatus] = useState("connecting");
  const [feedDetail, setFeedDetail] = useState("Waiting for Bybit public market feed.");
  const [displayNow, setDisplayNow] = useState(Date.now());
  const refreshing = useRef(false);
  const latestPrices = useRef<Record<string, string>>({});
  const latestLastPrices = useRef<Record<string, string>>({});
  const pricesDirty = useRef(false);
  const latestTickAt = useRef<number | null>(null);
  const lastReportedFailureAt = useRef<Record<string, number>>({});

  useEffect(() => {
    const timer = window.setInterval(() => {
      setDisplayNow(Date.now());
      if (pricesDirty.current) {
        setPrices({ ...latestPrices.current });
        setLastPrices({ ...latestLastPrices.current });
        pricesDirty.current = false;
      }
      setLastTickAt(latestTickAt.current);
    }, 100);
    return () => window.clearInterval(timer);
  }, []);
  const refresh = useCallback(async () => {
    if (refreshing.current) return;
    refreshing.current = true;
    try {
      const supabase = createClient();
      const reportFailure = (connection: Connection, errorKind: string, retryCount: number) => {
        const now = Date.now();
        const lastReported = lastReportedFailureAt.current[connection.id] ?? 0;
        if (now - lastReported < 60000) return;
        lastReportedFailureAt.current[connection.id] = now;
        void supabase.functions.invoke("report-client-error", {
          body: { connectionId: connection.id, errorKind, retryCount },
        }).then(({ error }) => {
          if (error) console.warn("Live position failure telemetry could not be recorded.", error.message);
        }).catch((error) => {
          console.warn("Live position failure telemetry could not be recorded.", error);
        });
      };
      const results = await Promise.all(
        connections.map(async (c) => {
          try {
            let data: LivePositionsResponse | null = null;
            let requestError: Error | null = null;
            let attempts = 0;
            // Browser/network fetch failures can happen even when the Edge Function
            // itself is healthy. Retry those briefly before surfacing an account error.
            for (let attempt = 0; attempt < 3; attempt++) {
              attempts = attempt + 1;
              const result = await supabase.functions.invoke<LivePositionsResponse>(
                "live-positions",
                { body: { connectionId: c.id } },
              );
              data = result.data;
              requestError = result.error;
              if (!requestError || !(
                requestError.name === "FunctionsFetchError" ||
                /failed to send a request to the edge function|network error|fetch failed/i.test(requestError.message ?? "")
              ) || attempt === 2) break;
              await new Promise((resolve) => window.setTimeout(resolve, 500 * (attempt + 1)));
            }
            const finalError = requestError?.message ?? data?.message ?? (data?.error ? String(data.error) : undefined);
            if (requestError && (
              requestError.name === "FunctionsFetchError" ||
              /failed to send a request to the edge function|network error|fetch failed/i.test(requestError.message ?? "")
            )) {
              reportFailure(c, "FunctionsFetchError", attempts);
            } else if (!finalError) {
              delete lastReportedFailureAt.current[c.id];
            }
            return {
              connectionId: c.id,
              label: c.label,
              environment: c.environment,
              positions: (data?.positions ?? []) as Position[],
              updatedAt: data?.updatedAt ?? new Date().toISOString(),
              error: finalError,
            };
          } catch (cause) {
            if (cause instanceof Error && (
              cause.name === "FunctionsFetchError" ||
              /failed to send a request to the edge function|network error|fetch failed/i.test(cause.message)
            )) reportFailure(c, "FunctionsFetchError", 1);
            return {
              connectionId: c.id,
              label: c.label,
              environment: c.environment,
              positions: [] as Position[],
              updatedAt: new Date().toISOString(),
              error: cause instanceof Error ? cause.message : "Live position request failed.",
            };
          }
        }),
      );
      setItems((previous) =>
        results.map((next) => {
          const lastGood = previous.find((item) => item.connectionId === next.connectionId);
          // A transient Edge Function/network error must never erase the last good positions.
          return next.error && lastGood
            ? { ...lastGood, error: next.error }
            : next;
        }),
      );
    } finally {
      refreshing.current = false;
      setBusy(false);
    }
  }, [connections]);
  useEffect(() => {
    let active = true;
    const run = async () => {
      if (!active) return;
      await refresh();
    };
    void run();
    const timer = window.setInterval(() => {
      void run();
    }, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [refresh]);
  const subscriptionsKey = items
    .map(
      (item) =>
        item.environment +
        "|" +
        item.positions.map((p) => p.market_type + ":" + p.symbol).join(","),
    )
    .join(";");
  useEffect(() => {
    const sockets: WebSocket[] = [];
    const reconnect: number[] = [];
    const stopFlags: Array<() => void> = [];
    const subscriptions = new Map<string, Set<string>>();
    for (const entry of subscriptionsKey.split(";").filter(Boolean)) {
      const [environment, positions] = entry.split("|");
      const normalizedEnvironment = environment.toLowerCase();
      // Bybit demo trading shares the mainnet public market-data feed.
      const host = normalizedEnvironment.includes("test")
        ? "wss://stream-testnet.bybit.com"
        : "wss://stream.bybit.com";
      for (const value of (positions ?? "").split(",").filter(Boolean)) {
        const [market, symbol] = value.split(":");
        if (market !== "linear" && market !== "inverse") continue;
        const key = environment + "|" + host + "|" + market;
        const topics = subscriptions.get(key) ?? new Set<string>();
        topics.add("tickers." + symbol);
        subscriptions.set(key, topics);
      }
    }
    for (const [key, topicSet] of subscriptions) {
      const [environment, host, market] = key.split("|");
      const topics = [...topicSet];
      let stopped = false;
      const connect = () => {
        if (stopped) return;
        let pingTimer: number | undefined;
        const socket = new WebSocket(host + "/v5/public/" + market);
        sockets.push(socket);
        socket.addEventListener("open", () => {
          setFeedStatus("subscribing");
          setFeedDetail("Connected · subscribing to " + topics.length + " market ticker(s).");
          socket.send(JSON.stringify({ op: "subscribe", args: topics }));
          pingTimer = window.setInterval(() => {
            if (socket.readyState === WebSocket.OPEN)
              socket.send(JSON.stringify({ op: "ping" }));
          }, 20000);
        });
        socket.addEventListener("message", (event) => {
          try {
            const msg = JSON.parse(String(event.data));
            if (msg?.op === "subscribe") {
              if (msg.success === true) {
                setFeedStatus("live");
                setFeedDetail("Bybit ticker subscription confirmed.");
              } else if (msg.success === false) {
                setFeedStatus("error");
                setFeedDetail(String(msg.ret_msg ?? "Bybit rejected ticker subscription."));
              }
              return;
            }
            if (typeof msg.topic !== "string" || !msg.topic.startsWith("tickers.")) return;
            const rows = Array.isArray(msg.data)
              ? msg.data
              : msg.data && typeof msg.data === "object"
                ? [msg.data]
                : [];
            if (rows.length) {
              setFeedStatus("live");
              setFeedDetail("Receiving Bybit " + market + " ticker updates.");
            }
            for (const row of rows) {
              const symbol = String(row?.symbol ?? msg.topic.slice(8));
              const priceKey = environment + ":" + market + ":" + symbol;
              const last = row?.lastPrice;
              const mark = row?.markPrice;
              let changed = false;
              if (last != null && Number.isFinite(Number(last))) {
                latestLastPrices.current[priceKey] = String(last);
                changed = true;
              }
              if (mark != null && Number.isFinite(Number(mark))) {
                latestPrices.current[priceKey] = String(mark);
                changed = true;
              }
              if (changed) {
                pricesDirty.current = true;
                latestTickAt.current = Date.now();
              }
            }
          } catch {}
        });
        socket.addEventListener("close", () => {
          if (pingTimer) window.clearInterval(pingTimer);
          if (!stopped) {
            setFeedStatus("reconnecting");
            setFeedDetail("Market feed disconnected. Reconnecting automatically…");
            reconnect.push(window.setTimeout(connect, 2500));
          }
        });
        socket.addEventListener("error", () => {
          setFeedStatus("error");
          setFeedDetail("Unable to connect to Bybit market feed; retrying…");
          socket.close();
        });
      };
      connect();
      stopFlags.push(() => {
        stopped = true;
      });
    }
    return () => {
      for (const stop of stopFlags) stop();
      for (const timer of reconnect) window.clearTimeout(timer);
      for (const socket of sockets) socket.close();
    };
  }, [subscriptionsKey]);
  const livePnl = (p: Position, environment: string) => {
    const mark = Number(
        prices[environment + ":" + p.market_type + ":" + p.symbol] ??
          p.mark_price,
      ),
      entry = Number(p.avg_price),
      size = Math.abs(Number(p.size));
    if (!mark || !entry || !size) return Number(p.unrealized_pnl || 0);
    if (p.market_type === "inverse")
      return (
        (p.side === "Buy"
          ? size * (1 / entry - 1 / mark)
          : size * (1 / mark - 1 / entry)) * mark
      );
    return (p.side === "Buy" ? 1 : -1) * size * (mark - entry);
  };
  const total = items.reduce(
    (sum, x) =>
      sum + x.positions.reduce((s, p) => s + livePnl(p, x.environment), 0),
    0,
  );
  return (
    <section className="mt-10 border-t border-white/[.08] pt-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight">Live open positions</h2>
          <p className="mt-1 text-xs text-[rgb(var(--muted))]">
            Position details refresh every 30 seconds. Mark prices and unrealized P&L update immediately on each Bybit WebSocket tick; price ticks are calculated in memory and are not written to the database.
          </p>
          <p className={`mt-2 inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-semibold ${feedStatus === "live" && lastTickAt != null && displayNow - lastTickAt < 5000 ? "border-emerald-500/25 bg-emerald-500/[.07] text-emerald-300" : feedStatus === "error" ? "border-rose-500/25 bg-rose-500/[.07] text-rose-300" : "border-amber-500/20 bg-amber-500/[.06] text-amber-200"}`}>
            Market feed: {feedStatus === "live" && lastTickAt != null ? (displayNow - lastTickAt < 5000 ? "Live · mark price " + Math.floor(Math.max(0, displayNow - lastTickAt) / 1000) + "s ago" : "Stale · waiting for next mark-price update") : feedStatus === "subscribing" ? "Subscribing…" : feedStatus === "reconnecting" ? "Reconnecting…" : feedStatus === "error" ? "Connection issue" : "Connecting…"}
          </p>
          <p className="mt-1 text-[10px] text-[rgb(var(--muted))]">{feedDetail}</p>
          <p className="mt-1 text-[11px] text-[rgb(var(--muted))]">
            Source:{" "}
            {connections.length === 1
              ? connections[0].label
              : "All connected APIs"}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-semibold uppercase tracking-[.12em] text-[rgb(var(--muted))]">
            Combined unrealized P&L ({currency})
          </p>
          <p
            className={`mt-1 font-display text-2xl font-semibold tracking-tight tabular-nums ${total >= 0 ? "text-emerald-300" : "text-rose-300"}`}
          >
            {money(total, currency, fxRate)}
          </p>
        </div>
      </div>
      {items.some((x) => x.error) && (
        <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/5 p-3 text-xs text-rose-200">
          {items
            .filter((x) => x.error)
            .map((x) => (
              <p key={x.connectionId}>
                {x.label}: {x.error}
              </p>
            ))}
        </div>
      )}
      <div className="mt-4 space-y-3">
        {items.flatMap((x) =>
          x.positions.map((p) => ({
            ...p,
            label: x.label,
            environment: x.environment,
          })),
        ).length ? (
          items.flatMap((x) =>
            x.positions.map((p, i) => (
              <article
                key={x.connectionId + p.market_type + p.symbol + p.side + i}
                className="border-b border-white/[.08] py-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">
                      {p.symbol}{" "}
                      <span className="text-xs uppercase text-[rgb(var(--muted))]">
                        {p.market_type}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-[rgb(var(--muted))]">
                      {x.label} · {x.environment === "demo" ? "Demo" : "Live"} ·{" "}
                      {p.side}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-[rgb(var(--muted))]">
                      Unrealized P&L ({currency})
                    </p>
                    <p
                      className={`font-semibold ${livePnl(p, x.environment) >= 0 ? "text-emerald-300" : "text-rose-300"}`}
                    >
                      {money(livePnl(p, x.environment), currency, fxRate)}
                    </p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                  <div>
                    <p className="text-[rgb(var(--muted))]">Size</p>
                    <p className="mt-1">{Number(p.size).toLocaleString("en-US",{maximumFractionDigits:4})}</p>
                  </div>
                  <div>
                    <p className="text-[rgb(var(--muted))]">Entry / Last / Mark</p>
                    <p className="mt-1">
                      {money(p.avg_price, currency, fxRate, 6)} /{" "}
                      {money(
                        lastPrices[
                          x.environment + ":" + p.market_type + ":" + p.symbol
                        ] ?? null,
                        currency, fxRate, 6
                      )} /{" "}
                      {money(
                        prices[
                          x.environment + ":" + p.market_type + ":" + p.symbol
                        ] ?? p.mark_price,
                        currency, fxRate, 6
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-[rgb(var(--muted))]">Leverage</p>
                    <p className="mt-1">{p.leverage ?? "—"}x</p>
                  </div>
                  <div>
                    <p className="text-[rgb(var(--muted))]">Liq. price</p>
                    <p className="mt-1">{money(p.liquidation_price, currency, fxRate, 6)}</p>
                  </div>
                </div>
              </article>
            )),
          )
        ) : (
          <p className="border-y border-dashed border-white/[.12] py-8 text-sm text-[rgb(var(--muted))]">
            {busy
              ? "Loading live exchange positions…"
              : "No open derivatives positions returned by connected accounts."}
          </p>
        )}
      </div>
    </section>
  );
}
