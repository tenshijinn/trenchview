// Percentage moves of a ratio over fixed look-back periods, for agent tools.

type ClosePoint = { time: number; close: number };

/**
 * Change from the close `seconds` before the latest candle to the latest close.
 * Null when history does not reach back that far (5% leeway for windows that
 * start a few minutes short) rather than quoting a shorter move as the full one.
 */
export function changeOver(candles: readonly ClosePoint[], seconds: number): number | null {
  const last = candles[candles.length - 1];
  const first = candles[0];
  if (!last || !first || candles.length < 2) return null;
  const target = last.time - seconds;
  let ref: ClosePoint | null = null;
  for (const c of candles) {
    if (c.time > target) break;
    ref = c;
  }
  if (!ref && first.time - target <= seconds * 0.05) ref = first;
  if (!ref || ref === last || !(ref.close > 0)) return null;
  return ((last.close - ref.close) / ref.close) * 100;
}

/** Highest high, lowest low and first-to-last change across the given candles. */
export function windowSummary(candles: readonly { high: number; low: number; close: number }[]) {
  const first = candles[0];
  const last = candles[candles.length - 1];
  if (!first || !last) return null;
  let high = -Infinity;
  let low = Infinity;
  for (const c of candles) {
    if (c.high > high) high = c.high;
    if (c.low < low) low = c.low;
  }
  return { high, low, change_pct: first.close > 0 ? ((last.close - first.close) / first.close) * 100 : 0 };
}
