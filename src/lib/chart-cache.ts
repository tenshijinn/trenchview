import type { Candle } from "./indicators";
import type { MarketSource } from "./market-sources";

export type ChartSnapshot = {
  candles: Candle[];
  sourceA: MarketSource | null;
  sourceB: MarketSource | null;
  delistedIds: string[];
};

type CacheEntry = { ts: number; snapshot: ChartSnapshot };

const CACHE_TTL_MS = 2 * 60 * 1000;
const MAX_ENTRIES = 12;
const cache = new Map<string, CacheEntry>();

/** Pair, timeframe, range and access all matter: a member's chart must not survive sign-out. */
export function chartCacheKey(input: {
  a: string;
  b: string;
  tf: string;
  range: string;
  deep: boolean;
  access: string;
}): string {
  return JSON.stringify([input.a, input.b, input.tf, input.range, input.deep, input.access]);
}

export function readChartCache(key: string): ChartSnapshot | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.ts > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  // Refresh insertion order so the small cache drops the least recently used chart.
  cache.delete(key);
  cache.set(key, hit);
  return hit.snapshot;
}

export function writeChartCache(key: string, snapshot: ChartSnapshot): void {
  // Empty responses can be transient provider failures; never replace a useful chart with one.
  if (!snapshot.candles.length) return;
  cache.delete(key);
  cache.set(key, { ts: Date.now(), snapshot });
  while (cache.size > MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (typeof oldest !== "string") break;
    cache.delete(oldest);
  }
}
