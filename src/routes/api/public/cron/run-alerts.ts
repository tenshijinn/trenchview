import { createFileRoute } from "@tanstack/react-router";
import { signalFor, isSignalKey } from "@/lib/backtest";
import { buildRatio, TIMEFRAMES, TF_WORDS } from "@/lib/market";
import { historyKeys } from "@/lib/market-sources";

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
  last_state: string | null;
};

const SIGNAL_MAP: Record<string, string> = {
  ema_cross: "ema",
  sma200: "sma200",
  supertrend: "supertrend",
  rsi: "rsi",
  macd: "macd",
  bollinger: "bollinger",
};

const KIND_WORDS: Record<string, string> = {
  ema_cross: "EMA 21 / 55 cross",
  sma200: "SMA 200 cross",
  supertrend: "Supertrend",
  rsi: "RSI 14",
  macd: "MACD",
  bollinger: "Bollinger bands",
  ratio_move: "Ratio move",
};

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

  type Series = { prices: [number, number][]; volumes: [number, number][] };
  const seriesCache = new Map<string, Series>();
  async function series(tokenId: string, days: string): Promise<Series> {
    const key = `${tokenId}:${days}`;
    if (!seriesCache.has(key)) {
      const { data } = await db
        .from("market_series")
        .select("points,volumes")
        .eq("token_id", tokenId)
        .in("days", historyKeys(days))
        .order("updated_at", { ascending: false }).limit(1).maybeSingle();
      seriesCache.set(key, {
        prices: (data?.points ?? []) as [number, number][],
        volumes: (data?.volumes ?? []) as [number, number][],
      });
    }
    return seriesCache.get(key)!;
  }

  for (const alert of rows) {
    if (!(await memberOk(alert.user_id))) continue;
    const tf = TIMEFRAMES.find((t) => t.k === alert.timeframe) ?? TIMEFRAMES[5]!;
    const days = String(tf.days);
    const [a, b] = await Promise.all([
      series(alert.token_a, days),
      series(alert.token_b, days),
    ]);
    if (a.prices.length < 60 || b.prices.length < 60) continue;
    const candles = buildRatio(a, b, tf.bucket);
    if (candles.length < 60) continue;

    let state: string;
    if (alert.kind === "ratio_move") {
      const pct = Number(alert.config?.["pct"] ?? 10);
      const last = candles[candles.length - 1]!;
      const first = candles[0]!;
      const change = ((last.close - first.open) / first.open) * 100;
      state = change >= pct ? "up" : change <= -pct ? "down" : "flat";
    } else {
      const key = SIGNAL_MAP[alert.kind];
      if (!key || !isSignalKey(key)) continue;
      const flags = signalFor(key, candles);
      state = flags[flags.length - 1] ? "long" : "flat";
    }

    // Nothing changed: leave it alone.
    if (state === alert.last_state) continue;

    // First check on a new alert only records where things stand, so the user
    // isn't messaged about a signal that was already running before they asked.
    if (alert.last_state === null) {
      await db.from("alerts").update({ last_state: state }).eq("id", alert.id);
      continue;
    }

    const pair = `$${alert.symbol_a.toUpperCase()} / $${alert.symbol_b.toUpperCase()}`;
    const window = TF_WORDS[alert.timeframe] ?? alert.timeframe;
    const name = KIND_WORDS[alert.kind] ?? alert.kind;
    let message: string;
    if (alert.kind === "ratio_move") {
      message =
        state === "flat"
          ? `${pair}: the move has settled back inside your threshold (${window} view).`
          : `${pair}: moved ${state} beyond your threshold on the ${window} view.`;
    } else {
      message =
        state === "long"
          ? `${pair}: ${name} turned BUY on the ${window} view.`
          : `${pair}: ${name} signal has ended on the ${window} view.`;
    }
    message += `\n\nOpen the chart: ${SITE}/app?a=${alert.token_a}&b=${alert.token_b}`;

    await deliver(db, {
      userId: alert.user_id,
      alertId: alert.id,
      message,
      email: alert.notify_email,
      telegram: alert.notify_telegram,
      emailTo: alert.notify_email_address,
      subject: `TrenchView — ${pair}`,
    });

    await db
      .from("alerts")
      .update({ last_state: state, last_fired_at: new Date().toISOString() })
      .eq("id", alert.id);
    fired += 1;
  }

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
