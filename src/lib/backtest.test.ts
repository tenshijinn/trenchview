import { runBacktestFromSignals } from "./backtest";
import { test, expect } from "vitest";
test("ATR stop overrides signal exit", () => {
  const c = Array.from({length: 40}, (_, i) => ({ time: i, open: 100, high: 101, low: 99, close: 100, volume: 1 }));
  c[30] = { time: 30, open: 100, high: 101, low: 90, close: 92, volume: 1 };
  const sig = [c.map(() => true)];
  const r = runBacktestFromSignals(c as any, sig, true);
  expect(r.stats.stopped).toBe(1);
  expect(r.trades[0]?.stopped).toBe(true);
  expect(runBacktestFromSignals(c as any, sig, false).stats.stopped).toBe(0);
});
