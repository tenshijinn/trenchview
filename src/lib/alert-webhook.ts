// Webhook delivery for alerts: address checks, the signal document sent to the
// receiver, and its signature. Client-safe and pure so every caller (alert job,
// test button, agent tools) builds identical documents.
import type { Candle } from "./indicators";
import { runBacktest, signalFor } from "./backtest";
import { SIGNAL_LABELS } from "./alert-signal";
import { STOP_LEVELS, stopAtr } from "./stop-levels";
import { tradeAction, tradeLeg, type TokenAsset } from "./token-contracts";

export type UrlCheck = { ok: true; url: string } | { ok: false; error: string };

const PRIVATE_V4 = [/^0\./, /^10\./, /^127\./, /^169\.254\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./];
const PRIVATE_NAMES = /(^|\.)(localhost|local|internal|lan|home|corp|intranet)$/;

/** Accepts only public https addresses, so the server is never pointed at a private network. */
export function checkWebhookUrl(raw: string): UrlCheck {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return { ok: false, error: "That is not a valid web address." };
  }
  if (u.protocol !== "https:") return { ok: false, error: "The address must start with https://." };
  if (u.username || u.password) return { ok: false, error: "Remove the username and password from the address." };
  const host = u.hostname.toLowerCase();
  const isV4 = /^\d+\.\d+\.\d+\.\d+$/.test(host);
  if (
    host.includes(":") || host.startsWith("[") || !host.includes(".") ||
    PRIVATE_NAMES.test(host) || (isV4 && PRIVATE_V4.some((r) => r.test(host)))
  ) {
    return { ok: false, error: "The address must be reachable from the public internet." };
  }
  const url = u.toString();
  if (url.length > 500) return { ok: false, error: "That address is too long." };
  return { ok: true, url };
}

export type SignalKind = "buy" | "exit" | "stop_hit" | "move_up" | "move_down" | "move_settled" | "test" | "rotate";

type AlertFacts = {
  id: string | null;
  token_a: string;
  token_b: string;
  symbol_a: string;
  symbol_b: string;
  timeframe: string;
};

const iso = (sec: number) => new Date(sec * 1000).toISOString();
const num = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? null : Number(v.toPrecision(8)));
const DIRECTION: Record<SignalKind, string> = {
  buy: "long", exit: "flat", stop_hit: "flat", move_up: "up", move_down: "down", move_settled: "flat", test: "long", rotate: "long",
};

/**
 * The document recorded for a fired alert and posted to the member's webhook.
 * Top-level `pair`, `indicator`, `direction`, `ratio` and `timeframe` stay flat
 * so receivers can drop them straight into a prompt template.
 */
export function signalPayload(opts: {
  id: string;
  alert: AlertFacts;
  signal: SignalKind;
  previousState: string | null;
  state: string;
  /** Indicator keys for a signals alert; empty for a ratio-move alert. */
  keys: string[];
  trailingStop: unknown;
  stopRatio: number | null;
  /** Threshold of a ratio-move alert. */
  pct: number | null;
  candles: Candle[];
  message: string;
  chartUrl: string;
  firedAt: string;
  test?: boolean;
  /** Chains and contract addresses of both tokens, looked up by exact ID; omitted when not looked up. */
  assets?: { a: TokenAsset; b: TokenAsset; resolved: boolean };
}) {
  const { alert, keys, candles } = opts;
  const last = candles[candles.length - 1] ?? null;
  const first = candles[0] ?? null;
  const atr = stopAtr(opts.trailingStop);
  const level = STOP_LEVELS.find((l) => l.atr === atr)?.key ?? "off";
  const lastIndex = candles.length - 1;
  const indicators = keys.map((k) => ({
    key: k,
    label: SIGNAL_LABELS[k] ?? k,
    long: lastIndex >= 0 ? signalFor(k, candles)[lastIndex] === true : false,
  }));
  const stats = keys.length && candles.length ? runBacktest(candles, keys, atr).stats : null;
  const assets = opts.assets ?? {
    a: { id: alert.token_a, symbol: alert.symbol_a.toUpperCase(), chains: [] },
    b: { id: alert.token_b, symbol: alert.symbol_b.toUpperCase(), chains: [] },
    resolved: false,
  };
  return {
    event: "alert",
    event_type: "alert",
    id: opts.id,
    test: opts.test === true,
    alert_id: alert.id,
    signal: opts.signal,
    direction: DIRECTION[opts.signal],
    // BUY = swap token B into token A; SELL = swap token A back into token B; null = not a trade signal.
    action: tradeAction(opts.signal),
    pair: `${alert.symbol_a.toUpperCase()}/${alert.symbol_b.toUpperCase()}`,
    token_a: alert.token_a,
    token_b: alert.token_b,
    symbol_a: alert.symbol_a.toUpperCase(),
    symbol_b: alert.symbol_b.toUpperCase(),
    timeframe: alert.timeframe,
    indicator: keys.length ? indicators.map((i) => i.label).join(" + ") : `Ratio moves ${opts.pct ?? 10}%`,
    kind: keys.length ? "signals" : "ratio_move",
    move_threshold_pct: keys.length ? null : (opts.pct ?? 10),
    indicators,
    state: opts.state,
    previous_state: opts.previousState,
    ratio: num(last?.close),
    usd_a: num(last?.usdA),
    usd_b: num(last?.usdB),
    candle_time: last ? iso(last.time) : null,
    trailing_stop: level,
    trailing_stop_atr: atr,
    trailing_stop_ratio: num(opts.stopRatio),
    comparison: {
      candles: candles.length,
      from: first ? iso(first.time) : null,
      change_pct: first && last && first.open ? num(((last.close - first.open) / first.open) * 100) : null,
    },
    backtest: stats
      ? {
          total_return_pct: num(stats.totalReturn),
          buy_hold_pct: num(stats.buyHold),
          win_rate_pct: num(stats.winRate),
          trades: stats.trades,
          max_drawdown_pct: num(stats.maxDrawdown),
          usd_return_pct: num(stats.usdReturn),
        }
      : null,
    trade: tradeLeg(opts.signal, assets.a, assets.b, assets.resolved),
    assets: { token_a: assets.a, token_b: assets.b },
    message: opts.message,
    chart_url: opts.chartUrl,
    timestamp: opts.firedAt,
  };
}

export type SignalPayload = ReturnType<typeof signalPayload>;

/** A sample document for the "send test" buttons; marked `test: true` so receivers can ignore it. */
export function testPayload(id: string, firedAt: string, chartUrl: string): SignalPayload {
  // A fixed, well-known Solana pair so the sample shows a complete trade block without a lookup.
  const assets = {
    a: { id: "solana", symbol: "SOL", chains: [{ chain: "solana", family: "solana" as const, chain_id: null, contract: "So11111111111111111111111111111111111111112", native: true, decimals: 9 }] },
    b: { id: "usd-coin", symbol: "USDC", chains: [{ chain: "solana", family: "solana" as const, chain_id: null, contract: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", native: false, decimals: 6 }] },
    resolved: true,
  };
  return signalPayload({
    id,
    assets,
    alert: { id: null, token_a: "solana", token_b: "usd-coin", symbol_a: "SOL", symbol_b: "USDC", timeframe: "1h" },
    signal: "test",
    previousState: "flat",
    state: "long",
    keys: [],
    trailingStop: false,
    stopRatio: null,
    pct: null,
    candles: [],
    message: "Test notification from TrenchView. If you can read this, your alerts will reach you.",
    chartUrl,
    firedAt,
    test: true,
  });
}

/** Lowercase hex HMAC-SHA256 of the exact body that is sent. */
export async function signBody(secret: string, body: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(body));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Headers for a delivery. The signature is repeated under the names common
 * receivers look for (GitHub-style, generic and TrenchView's own).
 */
export async function webhookHeaders(payload: { id: string; timestamp: string }, body: string, secret: string | null) {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "user-agent": "TrenchView-Webhook/1",
    "x-trenchview-event": "alert",
    "x-trenchview-delivery": payload.id,
    "x-trenchview-timestamp": payload.timestamp,
  };
  if (secret) {
    const hex = await signBody(secret, body);
    headers["x-trenchview-signature"] = `sha256=${hex}`;
    headers["x-hub-signature-256"] = `sha256=${hex}`;
    headers["x-signature-256"] = `sha256=${hex}`;
    headers["x-webhook-signature"] = hex;
  }
  return headers;
}
