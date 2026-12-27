import type { Candle } from "./indicators";
import { stopAtr, stopLabel, type StopAtr } from "./stop-levels";
import { atrSeries, isSignalKey, runBacktestFromSignals, signalFor, SIGNAL_KEYS } from "./backtest";

/** Most indicators one alert can combine. */
export const MAX_ALERT_SIGNALS = 5;

export const SIGNAL_LABELS: Record<string, string> = {
  ema: "EMA 21/55",
  sma: "SMA 200",
  bb: "Bollinger",
  supertrend: "Supertrend",
  "usd-anchor": "USD Anchor",
  vwap: "VWAP",
  rsi: "RSI 14",
  macd: "MACD",
  adx: "ADX",
};

/** Alerts saved before indicators could be combined name a single indicator in `kind`. */
const LEGACY_KIND_SIGNALS: Record<string, string> = {
  ema_cross: "ema",
  sma200: "sma",
  supertrend: "supertrend",
  rsi: "rsi",
  macd: "macd",
  bollinger: "bb",
};

type Config = Record<string, unknown> | null | undefined;

/** Unique, valid indicator keys in a stable order, capped at the alert limit. */
export function cleanSignals(keys: unknown): string[] {
  if (!Array.isArray(keys)) return [];
  const wanted = new Set(keys.filter((k): k is string => typeof k === "string" && isSignalKey(k)));
  return SIGNAL_KEYS.filter((k) => wanted.has(k)).slice(0, MAX_ALERT_SIGNALS);
}

/** The indicators an alert watches; empty for alerts that are not indicator alerts. */
export function alertSignalKeys(kind: string, config: Config): string[] {
  if (kind === "signals" || kind === "trending_runner") return cleanSignals(config?.["signals"]);
  const legacy = LEGACY_KIND_SIGNALS[kind];
  return legacy ? [legacy] : [];
}

/** The alert's trailing-stop level in ATRs; 0 when it has none. */
export const alertTrailingStop = (config: Config): StopAtr => stopAtr(config?.["trailingStop"]);

/** Short description for lists and messages, e.g. "EMA 21/55 + RSI 14 · Basic trailing stop". */
export function alertLabel(kind: string, config: Config): string {
  if (kind === "ratio_move") return `Ratio moves ${Number(config?.["pct"] ?? 10)}%`;
  const keys = alertSignalKeys(kind, config);
  if (!keys.length) return kind;
  const names = keys.map((k) => SIGNAL_LABELS[k] ?? k).join(" + ");
  const stop = stopLabel(config?.["trailingStop"]);
  const label = stop ? `${names} · ${stop} trailing stop` : names;
  return kind === "trending_runner" ? `Trending runner · ${label}` : label;
}

export type AlertState = "long" | "flat" | "stopped";

/**
 * Where a combined-indicator alert stands on the latest candle.
 * "long" needs every indicator to agree. With the trailing stop on, a trade
 * that hit its stop reads "stopped" until the indicators reset.
 */
export function alertState(
  candles: Candle[],
  keys: string[],
  trailingStop: boolean | number,
): { state: AlertState; stop: number | null } {
  const last = candles.length - 1;
  if (last < 0 || !keys.length) return { state: "flat", stop: null };
  const signals = keys.map((k) => signalFor(k, candles));
  if (!signals.every((s) => s[last])) return { state: "flat", stop: null };
  const mult = stopAtr(trailingStop);
  if (!mult) return { state: "long", stop: null };
  const atrs = atrSeries(candles);
  const { live } = runBacktestFromSignals(candles, signals, mult, atrs);
  if (live.stoppedOut) return { state: "stopped", stop: live.stop };
  const atr = atrs[last];
  const fresh = atr != null ? candles[last]!.close - atr * mult : null;
  return { state: "long", stop: live.stop ?? fresh };
}

/**
 * What to record and whether to message, given the stored state and the fresh one.
 * A stop-out holds until the indicators reset, so a buy never follows a stop directly;
 * the first check on a new alert only records where things stand.
 */
export function alertTransition(
  previous: string | null,
  current: AlertState,
): { state: AlertState; notify: "buy" | "ended" | "stopped" | null } {
  if (previous === "stopped" && current === "long") return { state: "stopped", notify: null };
  if (previous === null || previous === current) return { state: current, notify: null };
  if (current === "long") return { state: current, notify: "buy" };
  if (current === "stopped") return { state: current, notify: previous === "long" ? "stopped" : null };
  return { state: current, notify: previous === "long" ? "ended" : null };
}
