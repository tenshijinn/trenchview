import { createFileRoute } from "@tanstack/react-router";
import { stopLabel } from "@/lib/stop-levels";
import { alertLabel, alertSignalKeys, alertState, alertTrailingStop, alertTransition } from "@/lib/alert-signal";
import { buildRatio, TIMEFRAMES, TF_WORDS } from "@/lib/market";
import { alertDays, mapLimit, minAlertCandles, uniqueSeriesKeys } from "@/lib/alert-series";
import { signalPayload, type SignalKind } from "@/lib/alert-webhook";

type AlertRecord = {
  id: string;
  user_id: string;
  token_a: string;
  token_b: string;
  symbol_a: string;
  symbol_b: string;
  timeframe: string;
  kind: string;
  config: Record<string, any>;
  notify_email: boolean;
  notify_telegram: boolean;
  notify_email_address: string | null;
  notify_webhook: boolean;
  last_state: string | null;
};

// Keep a run well inside the request time limit and the outbound-request cap.
const REFRESH_BUDGET_MS = 20_000;
const REFRESH_CONCURRENCY = 3;

/** Ratio prices span many magnitudes; keep five meaningful digits. */
const price = (v: number) => (Math.abs(v) >= 1000 ? v.toFixed(2) : String(Number(v.toPrecision(5))));

const SITE = "https://token-swim-lane.lovable.app";

async function run(): Promise<{ checked: number; fired: number }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { deliver } = await import("@/lib/notify.server");
  const db = supabaseAdmin as any;

  const { data: alerts } = await db.from("alerts").select("*").eq("enabled", true);
  const rows = (alerts ?? []) as AlertRecord[];
  let fired = 0;

  // Alerts only run while the owner's membership is current; a lapsed member's
  // alerts stay saved and resume automatically when they subscribe again.
  const { isMemberForJob } = await import("@/lib/auth.server");
  const memberCache = new Map<string, boolean>();
  async function memberOk(userId: string): Promise<boolean> {
    if (!memberCache.has(userId)) memberCache.set(userId, await isMemberForJob(userId));
    return memberCache.get(userId)!;
  }

  // Fetch fresh prices here rather than relying on someone having the chart
  // open. Work is bounded by unique tokens, not by alerts or users: each
  // history is loaded once per run and only refreshed when its timeframe's
  // cache window has passed.
  type Series = { prices: [number, number][]; volumes: [number, number][] };
  const active: AlertRecord[] = [];
  for (const alert of rows) if (await memberOk(alert.user_id)) active.push(alert);

  const { loadSeries } = await import("@/lib/market-feed.server");
  const seriesCache = new Map<string, Series>();
  const deadline = Date.now() + REFRESH_BUDGET_MS;
  await mapLimit(uniqueSeriesKeys(active.filter(a => a.kind !== "trending_runner")), REFRESH_CONCURRENCY, async ({ tokenId, days }) => {
    try {
      // Past the time budget, use the stored copy; the next run refreshes it.
      const loaded = await loadSeries(db, tokenId, days, { refresh: Date.now() < deadline });
      if (loaded) seriesCache.set(`${tokenId}:${days}`, { prices: loaded.prices, volumes: loaded.volumes });
    } catch (e) {
      console.error("alert series load failed", tokenId, days, e);
    }
  });
  const EMPTY: Series = { prices: [], volumes: [] };

  for (const alert of active) {
    if (alert.kind === "trending_runner") continue;
    const tf = TIMEFRAMES.find((t) => t.k === alert.timeframe) ?? TIMEFRAMES[5]!;
    const days = alertDays(alert.timeframe);
    const a = seriesCache.get(`${alert.token_a}:${days}`) ?? EMPTY;
    const b = seriesCache.get(`${alert.token_b}:${days}`) ?? EMPTY;
    const needed = minAlertCandles(alert.kind);
    if (a.prices.length < needed || b.prices.length < needed) continue;
    const candles = buildRatio(a, b, tf.bucket);
    if (candles.length < needed) continue;

    const pair = `$${alert.symbol_a.toUpperCase()} / $${alert.symbol_b.toUpperCase()}`;
    const window = TF_WORDS[alert.timeframe] ?? alert.timeframe;
    let state: string;
    let message: string;
    let signal: SignalKind;
    let keys: string[] = [];
    let stopRatio: number | null = null;

    if (alert.kind === "ratio_move") {
      const pct = Number(alert.config?.["pct"] ?? 10);
      const last = candles[candles.length - 1]!;
      const first = candles[0]!;
      const change = ((last.close - first.open) / first.open) * 100;
      state = change >= pct ? "up" : change <= -pct ? "down" : "flat";
      // Nothing changed: leave it alone.
      if (state === alert.last_state) continue;
      // First check on a new alert only records where things stand, so the user
      // isn't messaged about a move that was already running before they asked.
      if (alert.last_state === null) {
        await db.from("alerts").update({ last_state: state }).eq("id", alert.id);
        continue;
      }
      signal = state === "up" ? "move_up" : state === "down" ? "move_down" : "move_settled";
      message =
        state === "flat"
          ? `${pair}: the move has settled back inside your threshold (${window} view).`
          : `${pair}: moved ${state} beyond your threshold on the ${window} view.`;
    } else {
      keys = alertSignalKeys(alert.kind, alert.config);
      if (!keys.length) continue;
      const trailing = alertTrailingStop(alert.config);
      const now = alertState(candles, keys, trailing);
      const next = alertTransition(alert.last_state, now.state);
      state = next.state;
      if (state === alert.last_state) continue;
      // Changes that need no message (first check, or the signal resetting after a stop) are just recorded.
      if (!next.notify) {
        await db.from("alerts").update({ last_state: state }).eq("id", alert.id);
        continue;
      }
      const name = alertLabel(alert.kind, { ...alert.config, trailingStop: false });
      const stop = now.stop != null ? price(now.stop) : null;
      stopRatio = now.stop;
      signal = next.notify === "buy" ? "buy" : next.notify === "stopped" ? "stop_hit" : "exit";
      if (next.notify === "buy") {
        message =
          keys.length > 1
            ? `${pair}: ${name} all agree — BUY on the ${window} view.`
            : `${pair}: ${name} turned BUY on the ${window} view.`;
        if (trailing && stop) message += `\n${stopLabel(trailing)} trailing stop (${trailing}× ATR) starts at ${stop} and follows the price up.`;
      } else if (next.notify === "stopped") {
        message = `${pair}: trailing stop hit${stop ? ` at ${stop}` : ""} on the ${window} view — EXIT. The next buy alert comes after the signal resets.`;
      } else {
        message = `${pair}: ${name} signal has ended on the ${window} view.`;
      }
    }
    const chartUrl = `${SITE}/app?a=${alert.token_a}&b=${alert.token_b}`;
    // Agents trade from this document, so name each token's chains and contracts by exact ID.
    const { resolveAssets } = await import("@/lib/token-contracts.server");
    const assets = await resolveAssets(alert);
    // The same document is kept as signal history and posted to the webhook.
    const payload = signalPayload({
      id: crypto.randomUUID(),
      alert,
      assets,
      signal,
      previousState: alert.last_state,
      state,
      keys,
      trailingStop: alert.config?.["trailingStop"],
      stopRatio,
      pct: alert.kind === "ratio_move" ? Number(alert.config?.["pct"] ?? 10) : null,
      candles,
      message,
      chartUrl,
      firedAt: new Date().toISOString(),
    });
    message += `\n\nOpen the chart: ${chartUrl}`;

    const { error: historyError } = await db
      .from("alert_signals")
      .insert({ id: payload.id, alert_id: alert.id, user_id: alert.user_id, signal, payload });
    if (historyError) console.error("alert signal history failed", alert.id, historyError.message);

    await deliver(db, {
      userId: alert.user_id,
      alertId: alert.id,
      message,
      email: alert.notify_email,
      telegram: alert.notify_telegram,
      emailTo: alert.notify_email_address,
      webhook: alert.notify_webhook,
      payload,
      subject: `TrenchView — ${pair}`,
    });

    await db
      .from("alerts")
      .update({ last_state: state, last_fired_at: new Date().toISOString() })
      .eq("id", alert.id);
    fired += 1;
  }

  const { runRunnerAlerts } = await import("@/lib/runner-alerts.server");
  fired += await runRunnerAlerts(db, active.filter(a => a.kind === "trending_runner"));
  await db.from("job_runs").insert({ job: "run-alerts", checked: rows.length, fired });

  return { checked: rows.length, fired };
}

export const Route = createFileRoute("/api/public/cron/run-alerts")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["ALERTS_CRON_SECRET"];
        if (!secret || request.headers.get("x-cron-secret") !== secret) {
          return new Response("Unauthorized", { status: 401 });
        }
        try {
          return Response.json(await run());
        } catch (e) {
          console.error("alert run failed", e);
          return new Response("Alert run failed", { status: 500 });
        }
      },
    },
  },
});
