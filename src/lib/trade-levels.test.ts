import { expect, test } from "vitest";
import { runBacktestFromSignals } from "./backtest";
import { tradeLevels } from "./trade-levels";

const candles = Array.from({ length: 5 }, (_, i) => ({ time: 1000 + i * 300, open: 100, high: 101, low: 99, close: 100, volume: 1 }));
const atr = [2, 8, 12, 16, 20];
const signals = [[true, true, false, false, false]];

test("stop corridor stays at entry minus 1 ATR, only from entry through exit", () => {
  const result = runBacktestFromSignals(candles, signals, true, atr, true);
  expect(tradeLevels(result.trades, candles, true, false)).toEqual([{ start: 1, end: 3, price: 98, kind: "stop" }]);
});

test("profit corridor stays at entry plus 1 ATR, only from entry through exit", () => {
  const result = runBacktestFromSignals(candles, signals, true, atr, true);
  expect(tradeLevels(result.trades, candles, false, true)).toEqual([{ start: 1, end: 3, price: 102, kind: "profit" }]);
});

test("unchecked stop and profit produce no corridors", () => {
  const result = runBacktestFromSignals(candles, signals, true, atr, true);
  expect(tradeLevels(result.trades, candles, false, false)).toEqual([]);
  const disabled = runBacktestFromSignals(candles, signals, false, atr, false);
  expect(tradeLevels(disabled.trades, candles, true, true)).toEqual([]);
});

test("open trade corridors stop at the latest candle", () => {
  const result = runBacktestFromSignals(candles, [[true, true, true, true, true]], true, atr, true);
  expect(tradeLevels(result.trades, candles, true, true)).toEqual([
    { start: 1, end: 4, price: 98, kind: "stop" },
    { start: 1, end: 4, price: 102, kind: "profit" },
  ]);
});

test("same-candle exits retain both recorded risk levels without joining other trades", () => {
  const hit = candles.map((c, i) => i === 1 ? { ...c, high: 103, low: 97 } : c);
  const result = runBacktestFromSignals(hit, signals, true, atr, true);
  expect(result.trades[0]?.stopped).toBe(true);
  expect(tradeLevels(result.trades, hit, true, true)).toEqual([
    { start: 1, end: 1, price: 98, kind: "stop" },
    { start: 1, end: 1, price: 102, kind: "profit" },
  ]);
});