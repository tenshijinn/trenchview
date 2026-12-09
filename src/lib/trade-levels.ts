import type { Trade } from "./backtest";
import type { Candle } from "./indicators";

/** One trade's trailing stop: the level in force from each candle index, through `end`. */
export type TradeLevel = { start: number; end: number; steps: { index: number; price: number }[] };

/** Candle indices keep stop lines aligned even when entry/exit is offscreen. */
export function tradeLevels(trades: Trade[], candles: Candle[], stopLoss: boolean | number): TradeLevel[] {
  if (!stopLoss) return [];
  const indices = new Map(candles.map((c, i) => [c.time, i]));
  const levels: TradeLevel[] = [];
  for (const trade of trades) {
    const start = indices.get(trade.entryTime);
    const end = trade.exitTime === null ? candles.length - 1 : indices.get(trade.exitTime);
    if (start === undefined || end === undefined || end < start) continue;
    const steps: TradeLevel["steps"] = [];
    for (const step of trade.stopPath ?? []) {
      const index = indices.get(step.time);
      if (index === undefined || index < start || index > end || !Number.isFinite(step.price)) continue;
      steps.push({ index, price: step.price });
    }
    if (steps.length) levels.push({ start, end, steps });
  }
  return levels;
}
