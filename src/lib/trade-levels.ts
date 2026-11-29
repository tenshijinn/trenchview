import type { Trade } from "./backtest";
import type { Candle } from "./indicators";

export type TradeLevel = { start: number; end: number; price: number; kind: "stop" | "profit" };

/** Candle indices keep risk corridors aligned even when entry/exit is offscreen. */
export function tradeLevels(trades: Trade[], candles: Candle[], stopLoss: boolean, takeProfit: boolean): TradeLevel[] {
  const indices = new Map(candles.map((c, i) => [c.time, i]));
  const levels: TradeLevel[] = [];
  for (const trade of trades) {
    const start = indices.get(trade.entryTime);
    const end = trade.exitTime === null ? candles.length - 1 : indices.get(trade.exitTime);
    if (start === undefined || end === undefined || end < start) continue;
    if (stopLoss && trade.stopLossPrice != null && Number.isFinite(trade.stopLossPrice)) {
      levels.push({ start, end, price: trade.stopLossPrice, kind: "stop" });
    }
    if (takeProfit && trade.takeProfitPrice != null && Number.isFinite(trade.takeProfitPrice)) {
      levels.push({ start, end, price: trade.takeProfitPrice, kind: "profit" });
    }
  }
  return levels;
}