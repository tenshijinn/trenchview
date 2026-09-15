import { createFileRoute } from "@tanstack/react-router";
import { candlesFrom, type Candle } from "@/lib/indicators";
import { signalFor, isSignalKey } from "@/lib/backtest";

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

function ratioCandles(
  a: Array<[number, number]>,
  b: Array<[number, number]>,
): Candle[] {
  const bMap = new Map(b.map(([t, p]) => [t, p]));
  const pts: Array<[number, number]> = [];
  for (const [t, p] of a) {
    const q = bMap.get(t);
    if (q && q > 0) pts.push([t, p / q]);
  }
  return candlesFrom(pts);
}

async function sendEmail(to: string, subject: string, text: string): Promise<boolean> {
  const key = process.env["RESEND_API_KEY"];
  const from = process.env["ALERTS_FROM_EMAIL"];
  if (!key || !from) return false;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to, subject, text }),
  });
  return res.ok;
}

async function sendTelegram(chatId: string, text: string): Promise<boolean> {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) return false;
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text }),
  });
  return res.ok;
}

async function run(): Promise<{ checked: number; fired: number }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;

  const { data: alerts } = await db.from("alerts").select("*").eq("enabled", true);
  const rows = (alerts ?? []) as AlertRecord[];
  let fired = 0;

  const seriesCache = new Map<string, Array<[number, number]>>();
  async function series(tokenId: string, days: string) {
    const key = `${tokenId}:${days}`;
    if (!seriesCache.has(key)) {
      const { data } = await db
        .from("market_series")
        .select("points")
        .eq("token_id", tokenId)
        .eq("days", days)
        .maybeSingle();
      seriesCache.set(key, (data?.points ?? []) as Array<[number, number]>);
    }
    return seriesCache.get(key)!;
  }

  for (const alert of rows) {
    const [a, b] = await Promise.all([
      series(alert.token_a, alert.timeframe),
      series(alert.token_b, alert.timeframe),
    ]);
    if (a.length < 60 || b.length < 60) continue;
    const candles = ratioCandles(a, b);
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

    if (state === alert.last_state || state === "flat") {
      if (state !== alert.last_state) {
        await db.from("alerts").update({ last_state: state }).eq("id", alert.id);
      }
      continue;
    }

    const message =
      alert.kind === "ratio_move"
        ? `$${alert.symbol_a.toUpperCase()} moved ${state} vs $${alert.symbol_b.toUpperCase()} beyond your threshold.`
        : `${alert.kind.replace("_", " ")} signal turned ${state} on $${alert.symbol_a.toUpperCase()} / $${alert.symbol_b.toUpperCase()}.`;

    if (alert.notify_email) {
      const { data: userRes } = await db.auth.admin.getUserById(alert.user_id);
      const email = userRes?.user?.email;
      const ok = email ? await sendEmail(email, "TrenchingView signal", message) : false;
      await db.from("alert_deliveries").insert({
        alert_id: alert.id,
        user_id: alert.user_id,
        channel: "email",
        message,
        ok,
      });
    }
    if (alert.notify_telegram) {
      const { data: link } = await db
        .from("telegram_links")
        .select("chat_id")
        .eq("user_id", alert.user_id)
        .maybeSingle();
      const ok = link?.chat_id ? await sendTelegram(link.chat_id, message) : false;
      await db.from("alert_deliveries").insert({
        alert_id: alert.id,
        user_id: alert.user_id,
        channel: "telegram",
        message,
        ok,
      });
    }

    await db
      .from("alerts")
      .update({ last_state: state, last_fired_at: new Date().toISOString() })
      .eq("id", alert.id);
    fired += 1;
  }

  return { checked: rows.length, fired };
}

export const Route = createFileRoute("/api/public/cron/run-alerts")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["LOVABLE_CRON_SECRET"];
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
