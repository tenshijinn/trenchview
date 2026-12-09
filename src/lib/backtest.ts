// @ts-nocheck -- numeric backtest math; array indices are bounds-checked by loops
import type { Candle } from "./indicators";
import { usdAnchor } from "./usd-anchor";
import { adx, bollinger, ema, macd, rsi, sma, supertrend, vwapBands } from "./indicators";
import { stopAtr } from "./stop-levels";

/** Indicators that carry a long/flat rule. Others (S&R, Fib) are drawing aids only. */
export const SIGNAL_KEYS = ["ema", "sma", "bb", "supertrend", "usd-anchor", "vwap", "rsi", "macd", "adx"];

export const SIGNAL_RULES: Record<string, string> = {
  ema: "EMA 21 above EMA 55",
  sma: "Price above SMA 200",
  bb: "Reclaimed lower band, out above upper band",
  supertrend: "Supertrend pointing up",
  "usd-anchor": "USD Anchor candle is green (ratio up and neither token down in USD)",
  vwap: "Reclaimed lower VWAP band, out at VWAP centre",
  rsi: "RSI 14 above 50",
  macd: "MACD histogram positive",
  adx: "+DI above -DI and ADX above 20",
};

export const isSignalKey = (k: string) => SIGNAL_KEYS.includes(k);

/** Per-bar long (true) / flat (false) signal. Warm-up bars are flat. */
export function signalFor(key: string, candles: Candle[]): boolean[] {
  const n = candles.length;
  const out: boolean[] = Array(n).fill(false);
  const closes = candles.map((c) => c.close);
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const vols = candles.map((c) => c.volume);

  if (key === "ema") {
    const f = ema(closes, 21);
    const s = ema(closes, 55);
    for (let i = 0; i < n; i++) out[i] = f[i] != null && s[i] != null && f[i] > s[i];
  } else if (key === "sma") {
    const s = sma(closes, 200);
    for (let i = 0; i < n; i++) out[i] = s[i] != null && closes[i] > s[i];
  } else if (key === "bb") {
    const { up, dn } = bollinger(closes, 20, 2);
    let long = false;
    for (let i = 0; i < n; i++) {
      if (up[i] == null || dn[i] == null) {
        out[i] = false;
        continue;
      }
      if (closes[i] > up[i]) long = false;
      else if (closes[i] > dn[i] && i > 0 && dn[i - 1] != null && closes[i - 1] <= dn[i - 1])
        long = true;
      out[i] = long;
    }
  } else if (key === "supertrend") {
    const { dir } = supertrend(highs, lows, closes, 10, 3);
    for (let i = 0; i < n; i++) out[i] = dir[i] === 1;
  } else if (key === "usd-anchor") {
    // Same state that paints the candle green on the chart; bars without aligned USD quotes stay flat.
    const green = new Map(usdAnchor(candles).map((p) => [p.time, p.expansion]));
    for (let i = 0; i < n; i++) out[i] = green.get(candles[i].time) === true;
  } else if (key === "vwap") {
    const { v, dn } = vwapBands(highs, lows, closes, vols, 2);
    let long = false;
    for (let i = 1; i < n; i++) {
      if (long && closes[i] >= v[i]) long = false;
      else if (!long && closes[i] > dn[i] && closes[i - 1] <= dn[i - 1] && closes[i] < v[i]) long = true;
      out[i] = long;
    }
  } else if (key === "rsi") {
    const r = rsi(closes, 14);
    for (let i = 0; i < n; i++) out[i] = r[i] != null && r[i] > 50;
  } else if (key === "macd") {
    const { hist } = macd(closes, 12, 26, 9);
    for (let i = 0; i < n; i++) out[i] = hist[i] != null && hist[i] > 0;
  } else if (key === "adx") {
    const a = adx(highs, lows, closes, 14);
    for (let i = 0; i < n; i++)
      out[i] =
        a.adx[i] != null && a.pdi[i] != null && a.mdi[i] != null && a.adx[i] > 20 && a.pdi[i] > a.mdi[i];
  }
  return out;
}

export type Trade = {
  entryTime: number;
  exitTime: number | null;
  entry: number;
  exit: number | null;
  pct: number;
  /** Token A's USD change over the trade, from candle-close USD quotes; null when a quote is missing. */
  usdPct: number | null;
  stopped?: boolean;
  /** Trailing stop in force when the trade ended (or now, if open); null when disabled or ATR is unavailable. */
  stopLossPrice: number | null;
  /** Each level the trailing stop held, from the candle it took effect on. Empty when disabled. */
  stopPath: { time: number; price: number }[];
};

export type BacktestStats = {
  totalReturn: number;
  buyHold: number;
  winRate: number;
  trades: number;
  maxDrawdown: number;
  avgTrade: number;
  exposure: number;
  stopped: number;
  /** Compounded USD result of holding Token A during each trade (dollars when flat). */
  usdReturn: number | null;
  /** Holding the fixed 50/50 USD basket over the same candles. */
  usdBasket: number | null;
};

export type BacktestResult = {
  trades: Trade[];
  equity: { time: number; value: number }[];
  hold: { time: number; value: number }[];
  stats: BacktestStats;
  /** Where things stand on the latest candle: stopped out and waiting for the signal to reset, and the stop in force. */
  live: { stoppedOut: boolean; stop: number | null };
};

const EMPTY: BacktestResult = {
  trades: [],
  equity: [],
  hold: [],
  stats: {
    totalReturn: 0,
    buyHold: 0,
    winRate: 0,
    trades: 0,
    maxDrawdown: 0,
    avgTrade: 0,
    exposure: 0,
    stopped: 0,
    usdReturn: null,
    usdBasket: null,
  },
  live: { stoppedOut: false, stop: null },
};

/** A stop level in ATRs (1, 2 or 4), or the original on/off switch. */
export type StopSetting = boolean | number;

/** ATR(14) on the given candles (EMA of true range). */
export function atrSeries(candles: Candle[], p = 14): (number | null)[] {
  const tr = candles.map((c, i) =>
    i === 0
      ? c.high - c.low
      : Math.max(c.high - c.low, Math.abs(c.high - candles[i - 1].close), Math.abs(c.low - candles[i - 1].close)),
  );
  return ema(tr, p);
}

/**
 * Long-only, full position, entry/exit at the next bar's open.
 * With `stopLoss` (a level of 1, 2 or 4 ATR; `true` means 1), a trailing stop
 * starts that many ATR below entry and, after each candle closes, moves up to
 * the same distance below that close if that is higher; it never
 * moves down. A stop hit overrides the indicator exit, and the strategy then
 * waits for the signal to reset before re-entering.
 */
export function runBacktestFromSignals(
  candles: Candle[],
  signals: boolean[][],
  stopLoss: StopSetting = false,
  atrCache?: (number | null)[],
): BacktestResult {
  const mult = stopAtr(stopLoss);
  const n = candles.length;
  if (n < 3 || !signals.length) return EMPTY;

  const combined: boolean[] = Array(n).fill(false);
  for (let i = 0; i < n; i++) combined[i] = signals.every((s) => s[i]);

  const trades: Trade[] = [];
  const equity: { time: number; value: number }[] = [];
  const hold: { time: number; value: number }[] = [];
  let eq = 1;
  let peak = 1;
  let maxDd = 0;
  let inPos = false;
  let entry = 0;
  let entryTime = 0;
  let bars = 0;
  let stopPx = -Infinity;
  let stopPath: { time: number; price: number }[] = [];
  let hitStop: number | null = null;
  let waitReset = false;
  let stoppedCount = 0;
  const atrs = mult ? atrCache ?? atrSeries(candles) : null;
  const first = candles[1].open || candles[0].close;
  let entryUsd: number | null = null;
  let eqUsd = 1;
  let usdOk = true;
  const quote = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);
  const usdPct = (exitUsd: number | null) => {
    if (entryUsd == null || exitUsd == null) {
      usdOk = false;
      return null;
    }
    eqUsd *= exitUsd / entryUsd;
    return (exitUsd / entryUsd - 1) * 100;
  };
  const stopNow = () => (Number.isFinite(stopPx) ? stopPx : null);

  for (let i = 1; i < n; i++) {
    const c = candles[i];
    const want = combined[i - 1];
    if (!want) waitReset = false;
    if (want && !inPos && !waitReset) {
      inPos = true;
      entry = c.open;
      entryTime = c.time;
      // The open is the moment after the previous close, whose USD quote is known.
      entryUsd = quote(candles[i - 1].usdA);
      const a = atrs?.[i - 1];
      stopPx = mult && a != null ? entry - a * mult : -Infinity;
      stopPath = Number.isFinite(stopPx) ? [{ time: c.time, price: stopPx }] : [];
    } else if (!want && inPos) {
      inPos = false;
      eq *= c.open / entry;
      trades.push({
        entryTime,
        stopLossPrice: stopNow(),
        stopPath,
        exitTime: c.time,
        entry,
        exit: c.open,
        pct: (c.open / entry - 1) * 100,
        usdPct: usdPct(quote(candles[i - 1].usdA)),
      });
    }
    if (inPos && atrs && c.low <= stopPx) {
      const px = Math.min(c.open, stopPx);
      inPos = false;
      waitReset = true;
      hitStop = stopPx;
      stoppedCount++;
      bars++;
      eq *= px / entry;
      trades.push({ entryTime, exitTime: c.time, entry, exit: px, pct: (px / entry - 1) * 100, usdPct: usdPct(quote(c.usdA)), stopped: true, stopLossPrice: stopNow(), stopPath });
    }
    if (inPos && atrs) {
      // Ratchet on the close just printed; it only applies from the next candle, so nothing looks ahead.
      const a = atrs[i];
      const next = a != null ? c.close - a * mult : -Infinity;
      if (next > stopPx) {
        stopPx = next;
        if (i + 1 < n) stopPath.push({ time: candles[i + 1].time, price: stopPx });
      }
    }
    if (inPos) bars++;
    const mark = inPos ? eq * (c.close / entry) : eq;
    peak = Math.max(peak, mark);
    maxDd = Math.max(maxDd, (peak - mark) / peak);
    equity.push({ time: c.time, value: mark });
    hold.push({ time: c.time, value: c.close / first });
  }

  const live = { stoppedOut: waitReset, stop: waitReset ? hitStop : inPos ? stopNow() : null };

  if (inPos) {
    const c = candles[n - 1];
    eq *= c.close / entry;
    trades.push({
      entryTime,
      stopLossPrice: stopNow(),
      stopPath,
      exitTime: null,
      entry,
      exit: c.close,
      pct: (c.close / entry - 1) * 100,
      usdPct: usdPct(quote(c.usdA)),
    });
  }

  const a0 = quote(candles[0].usdA);
  const b0 = quote(candles[0].usdB);
  const a1 = quote(candles[n - 1].usdA);
  const b1 = quote(candles[n - 1].usdB);
  const hasUsd = a0 != null && b0 != null && a1 != null && b1 != null;

  const wins = trades.filter((t) => t.pct > 0).length;
  return {
    trades,
    equity,
    hold,
    live,
    stats: {
      totalReturn: (eq - 1) * 100,
      buyHold: (candles[n - 1].close / first - 1) * 100,
      winRate: trades.length ? (wins / trades.length) * 100 : 0,
      trades: trades.length,
      maxDrawdown: maxDd * 100,
      avgTrade: trades.length ? trades.reduce((s, t) => s + t.pct, 0) / trades.length : 0,
      exposure: ((bars / (n - 1)) * 100) || 0,
      stopped: stoppedCount,
      usdReturn: hasUsd && usdOk ? (eqUsd - 1) * 100 : null,
      usdBasket: hasUsd ? ((a1 / a0 + b1 / b0) / 2 - 1) * 100 : null,
    },
  };
}

export function runBacktest(candles: Candle[], keys: string[], stopLoss: StopSetting = false): BacktestResult {
  const used = keys.filter(isSignalKey);
  if (!used.length || candles.length < 3) return EMPTY;
  return runBacktestFromSignals(
    candles,
    used.map((k) => signalFor(k, candles)),
    stopLoss,
  );
}

export type ComboRow = { keys: string[]; stats: BacktestStats };

/** Every non-empty subset of the given signal indicators, ranked by total return. */
export function rankCombos(candles: Candle[], keys: string[], stopLoss: StopSetting = false): ComboRow[] {
  const used = keys.filter(isSignalKey).slice(0, SIGNAL_KEYS.length);
  if (!used.length || candles.length < 3) return [];
  const cache = used.map((k) => signalFor(k, candles));
  const atrs = stopLoss ? atrSeries(candles) : undefined;
  const rows: ComboRow[] = [];
  for (let mask = 1; mask < 1 << used.length; mask++) {
    const sel: string[] = [];
    const sigs: boolean[][] = [];
    for (let i = 0; i < used.length; i++) {
      if (mask & (1 << i)) {
        sel.push(used[i]);
        sigs.push(cache[i]);
      }
    }
    rows.push({ keys: sel, stats: runBacktestFromSignals(candles, sigs, stopLoss, atrs).stats });
  }
  return rows.sort((a, b) => b.stats.totalReturn - a.stats.totalReturn);
}
