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

test("ATR take profit exits at entry + 1 ATR", () => {
  const c = Array.from({length: 40}, (_, i) => ({ time: i, open: 100, high: 101, low: 99, close: 100, volume: 1 }));
  c[30] = { time: 30, open: 100, high: 110, low: 99, close: 108, volume: 1 };
  const sig = [c.map(() => true)];
  const r = runBacktestFromSignals(c as any, sig, false, undefined, true);
  expect(r.stats.tookProfit).toBe(1);
  expect(r.trades[0]?.tookProfit).toBe(true);
  expect(r.trades[0]!.pct).toBeGreaterThan(0);
  expect(r.trades[0]!.pct).toBeLessThan(10);
});

import { signalFor } from "./backtest";
test("VWAP buys lower-band reclaim, closes at centre", () => {
  const closes = [100,100,100,100,100,100,100,100,80,95,99,105,106];
  const c = closes.map((x,i)=>({time:i,open:x,high:x,low:x,close:x,volume:1}));
  const s = signalFor("vwap", c as any);
  expect(s.slice(0,9).some(Boolean)).toBe(false);
  expect(s[9]).toBe(true);
  expect(s[11]).toBe(false);
});
