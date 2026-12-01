import type { Candle } from "./indicators";
import type { MarketSource } from "./market-sources";

export type Token = {
  id: string;
  symbol: string;
  name: string;
  image: string;
  chg: number | null;
  volume?: number | null;
  mcap?: number | null;
  rank?: number | null;
  remote?: boolean;
  source?: MarketSource;
  delisted?: boolean;
  unavailable?: boolean;
  /** Free plan: tokens outside the free allowance are shown blurred and not selectable. */
  locked?: boolean;
};


export type Series = {
  prices: [number, number][];
  volumes?: [number, number][];
  total_volumes?: [number, number][];
};

const STABLE_SYMBOLS = new Set([
  "USDT","USDC","USDE","USDS","DAI","FDUSD","PYUSD","USDD","TUSD","USDG","FRAX","SUSD",
  "USDY","GUSD","LUSD","USR","USDX","BUSD","USD1","AUSD","EURC","USDB",
]);
const WRAP_RE =
  /(wormhole|portal|bridged|wrapped|\bwbtc\b|\bweth\b|\bwsol\b|\bcbbtc\b|\bwbnb\b|\bwsteth\b|\bweeth\b|liquid staked|staked ether|lido)/i;

export function isBridgedOrStable(c: Token) {
  const sym = (c.symbol || "").toUpperCase();
  if (STABLE_SYMBOLS.has(sym)) return true;
  if (/^W[A-Z]{2,5}$/.test(sym) && sym !== "WIF" && sym !== "WEN") return true;
  return WRAP_RE.test(c.name || "") || WRAP_RE.test(sym);
}

export type Timeframe = { k: string; label: string; days: number | "max"; bucket: number };

export const TIMEFRAMES: Timeframe[] = [
  { k: "5m", label: "5m", days: 1, bucket: 300 },
  { k: "15m", label: "15m", days: 1, bucket: 900 },
  { k: "1h", label: "1H", days: 7, bucket: 3600 },
  { k: "4h", label: "4H", days: 30, bucket: 14400 },
  { k: "12h", label: "12H", days: 90, bucket: 43200 },
  { k: "1d", label: "1D", days: 365, bucket: 86400 },
  { k: "1w", label: "1W", days: 730, bucket: 604800 },
  { k: "1M", label: "1M", days: 730, bucket: 2592000 },
];

export const TF_WORDS: Record<string, string> = {
  "5m": "5 minutes",
  "15m": "15 minutes",
  "1h": "hour",
  "4h": "4 hours",
  "12h": "12 hours",
  "1d": "day",
  "1w": "week",
  "1M": "month",
};

/** Merge both time axes inside their overlap and resample the A/B ratio into OHLC candles. */
export function buildRatio(
  a: { prices: [number, number][]; volumes: [number, number][] },
  b: { prices: [number, number][]; volumes: [number, number][] },
  bucketSec: number,
): Candle[] {
  const aPrices = a.prices;
  const bPrices = b.prices;
  const aVol = a.volumes;
  if (!aPrices.length || !bPrices.length) return [];

  // Ratio only exists while BOTH assets trade: clip to the overlapping window.
  const sortedA = [...aPrices].filter((p) => p[1] > 0).sort((x, y) => x[0] - y[0]);
  const sortedB = [...bPrices].filter((p) => p[1] > 0).sort((x, y) => x[0] - y[0]);
  if (!sortedA.length || !sortedB.length) return [];
  const start = Math.max(sortedA[0]![0], sortedB[0]![0]);
  const end = Math.min(sortedA[sortedA.length - 1]![0], sortedB[sortedB.length - 1]![0]);
  if (end < start) return [];
  const volAt = new Map<number, number>();
  for (const v of aVol) volAt.set(v[0], v[1]);

  // Merge both time axes; each side uses its last known price at or before t
  // (never a future price), so candles land on the real date/time of both quotes.
  const times = [...new Set([...sortedA, ...sortedB].map((p) => p[0]))]
    .filter((t) => t >= start && t <= end)
    .sort((x, y) => x - y);

  const bucketMs = bucketSec * 1000;
  const buckets = new Map<
    number,
    { time: number; first: number; hi: number; lo: number; close: number; volume: number; usdA: number; usdB: number; usdTime: number }
  >();

  let ia = 0;
  let ib = 0;
  for (const t of times) {
    while (ia + 1 < sortedA.length && sortedA[ia + 1]![0] <= t) ia++;
    while (ib + 1 < sortedB.length && sortedB[ib + 1]![0] <= t) ib++;
    const ap = sortedA[ia]!;
    const bp = sortedB[ib]!;
    if (ap[0] > t || bp[0] > t) continue;
    const ratio = ap[1] / bp[1];
    const vol = ap[0] === t ? (volAt.get(t) ?? 0) : 0;
    const key = Math.floor(t / bucketMs) * bucketMs;
    let c = buckets.get(key);
    if (!c) {
      c = {
        time: Math.floor(key / 1000),
        first: ratio,
        hi: ratio,
        lo: ratio,
        close: ratio,
        volume: 0,
        usdA: ap[1],
        usdB: bp[1],
        usdTime: Math.floor(t / 1000),
      };
      buckets.set(key, c);
    }
    c.hi = Math.max(c.hi, ratio);
    c.lo = Math.min(c.lo, ratio);
    c.close = ratio;
    c.usdA = ap[1];
    c.usdB = bp[1];
    c.usdTime = Math.floor(t / 1000);
    c.volume += vol;
  }

  const arr = [...buckets.values()].sort((x, y) => x.time - y.time);
  let prev: number | null = null;
  return arr.map((c) => {
    const open = prev == null ? c.first : prev;
    const high = Math.max(c.hi, open, c.close);
    const low = Math.min(c.lo, open, c.close);
    prev = c.close;
    return { time: c.time, open, high, low, close: c.close, volume: c.volume, usdA: c.usdA, usdB: c.usdB, usdTime: c.usdTime };
  });
}

/* ---- browser-side cache of the token universe ---- */
const UNIVERSE_KEY = "tv-market-feed-v2";

export type MarketCache = { gainers: Token[]; rest: Token[] };

export function cachedMarket(): MarketCache {
  try {
    const raw = localStorage.getItem(UNIVERSE_KEY);
    if (!raw) return { gainers: [], rest: [] };
    const c = JSON.parse(raw) as { ts?: number; gainers?: Token[]; rest?: Token[] };
    // Stale lists show yesterday's gainers as defaults, so drop them after 15 minutes.
    if (!c.ts || Date.now() - c.ts > 15 * 60 * 1000) {
      localStorage.removeItem(UNIVERSE_KEY);
      return { gainers: [], rest: [] };
    }
    return { gainers: c.gainers ?? [], rest: c.rest ?? [] };
  } catch {
    return { gainers: [], rest: [] };
  }
}

export function storeMarket(m: MarketCache) {
  try {
    localStorage.setItem(UNIVERSE_KEY, JSON.stringify({ ts: Date.now(), ...m }));
  } catch {
    /* ignore */
  }
}

