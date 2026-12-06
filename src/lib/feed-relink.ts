import type { Token } from "./market";

/** A saved asset whose CoinGecko listing was removed, with a price-verified successor when one exists. */
export type FeedRelink = { id: string; symbol: string; replacement: Token | null; matchedDays: number };

export const RELINK_MIN_DAYS = 30;
export const RELINK_MEDIAN_DIFF = 0.02;
export const RELINK_DAY_DIFF = 0.1;
export const RELINK_DAY_SHARE = 0.9;

/** First quote of each UTC day, so daily and intraday histories compare like for like. */
export function dailyOpens(points: readonly (readonly [number, number])[]): Map<number, number> {
  const days = new Map<number, [number, number]>();
  for (const [ts, price] of points) {
    if (!Number.isFinite(ts) || !Number.isFinite(price) || price <= 0) continue;
    const day = Math.floor(ts / 86_400_000);
    const seen = days.get(day);
    if (!seen || ts < seen[0]) days.set(day, [ts, price]);
  }
  return new Map([...days].map(([day, [, price]]) => [day, price]));
}

/**
 * Two listings are the same asset only when their dollar prices agree day by day:
 * a shared ticker or name is never enough.
 */
export function priceMatch(a: Map<number, number>, b: Map<number, number>): { days: number; ok: boolean } {
  const diffs: number[] = [];
  for (const [day, price] of a) {
    const other = b.get(day);
    if (other !== undefined) diffs.push(Math.abs(price / other - 1));
  }
  const days = diffs.length;
  if (days < RELINK_MIN_DAYS) return { days, ok: false };
  diffs.sort((x, y) => x - y);
  const median = diffs[Math.floor(days / 2)]!;
  const close = diffs.filter(d => d <= RELINK_DAY_DIFF).length / days;
  return { days, ok: median <= RELINK_MEDIAN_DIFF && close >= RELINK_DAY_SHARE };
}
