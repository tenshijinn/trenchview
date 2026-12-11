import { TIMEFRAMES } from "./market";

export type SeriesKey = { tokenId: string; days: string };

/** Price window (in days) an alert's timeframe is charted over. */
export function alertDays(timeframe: string): string {
  const tf = TIMEFRAMES.find((t) => t.k === timeframe) ?? TIMEFRAMES[5]!;
  return String(tf.days);
}

/**
 * Fewest ratio candles an alert needs before it is checked. A move alert only
 * compares two prices; indicator alerts need a short warm-up, kept low enough
 * that weekly and monthly alerts run on the history available.
 */
export const minAlertCandles = (kind: string): number => (kind === "ratio_move" ? 2 : 20);

/**
 * The price histories a batch of alerts needs, each listed once however many
 * alerts share it, shortest window first so fast-moving alerts refresh first.
 */
export function uniqueSeriesKeys(
  alerts: { token_a: string; token_b: string; timeframe: string }[],
): SeriesKey[] {
  const seen = new Map<string, SeriesKey>();
  for (const alert of alerts) {
    const days = alertDays(alert.timeframe);
    for (const tokenId of [alert.token_a, alert.token_b]) {
      const key = `${tokenId}:${days}`;
      if (!seen.has(key)) seen.set(key, { tokenId, days });
    }
  }
  return [...seen.values()].sort((x, y) => Number(x.days) - Number(y.days));
}

/** Run `fn` over `items` with at most `limit` in flight at once. */
export async function mapLimit<T>(items: T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const item = items[next++]!;
      await fn(item);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}
