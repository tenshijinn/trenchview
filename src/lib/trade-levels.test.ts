import { expect, test } from "vitest";
import { runBacktestFromSignals } from "./backtest";
import { tradeLevels } from "./trade-levels";

const flat = (i: number, close = 100) => ({ time: 1000 + i * 300, open: close, high: close + 1, low: close - 1, close, volume: 1 });
const candles = Array.from({ length: 5 }, (_, i) => flat(i));
const atr = [2, 2, 2, 2, 2];
const signals = [[true, true, false, false, false]];

test("stop line starts at entry minus 1 ATR and only spans entry through exit", () => {
  const result = runBacktestFromSignals(candles, signals, true, atr);
  expect(tradeLevels(result.trades, candles, true)).toEqual([{ start: 1, end: 3, steps: [{ index: 1, price: 98 }] }]);
});

test("stop line steps up with higher closes and never steps down", () => {
  const rising = [flat(0), flat(1), flat(2, 110), flat(3, 109.5), flat(4, 120)];
  const result = runBacktestFromSignals(rising, [[true, true, true, true, true]], true, atr);
  expect(tradeLevels(result.trades, rising, true)).toEqual([
    { start: 1, end: 4, steps: [{ index: 1, price: 98 }, { index: 3, price: 108 }] },
  ]);
  // The last close lifts the stop for the next candle, which is not on the chart yet.
  expect(result.trades[0]?.stopLossPrice).toBe(118);
});

test("switched off, no stop line is drawn", () => {
  const on = runBacktestFromSignals(candles, signals, true, atr);
  expect(tradeLevels(on.trades, candles, false)).toEqual([]);
  const off = runBacktestFromSignals(candles, signals, false, atr);
  expect(tradeLevels(off.trades, candles, true)).toEqual([]);
});
