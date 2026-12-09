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

test("trailing stop locks in gains: a rally then a drop exits above entry", () => {
  const bar = (i: number, v: number) => ({ time: i, open: v, high: v + 1, low: v - 1, close: v, volume: 1 });
  const c = [bar(0, 100), bar(1, 100), bar(2, 120), bar(3, 140), { time: 4, open: 140, high: 141, low: 100, close: 101, volume: 1 }, bar(5, 101)];
  const atr = c.map(() => 5);
  const r = runBacktestFromSignals(c as any, [c.map(() => true)], true, atr);
  // Entry 100 (stop 95); closes of 100, 120, 140 lift it to 135, where the drop exits.
  expect(r.trades).toHaveLength(1);
  expect(r.trades[0]!.stopped).toBe(true);
  expect(r.trades[0]!.exit).toBe(135);
  expect(r.trades[0]!.pct).toBeCloseTo(35);
  expect(r.live.stoppedOut).toBe(true);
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

import { runBacktest } from "./backtest";
const usdCandle = (time: number, ratio: number, usdA: number, usdB: number) =>
  ({ time, open: ratio, high: ratio, low: ratio, close: ratio, volume: 1, usdA, usdB });

test("USD Anchor is long only while ratio is up and neither token is down in USD", () => {
  const c = [
    usdCandle(0, 1, 100, 100),
    usdCandle(1, 95 / 85, 95, 85), // ratio up, both losing USD
    usdCandle(2, 115 / 105, 115, 105), // ratio up, both gaining USD
    usdCandle(3, 105 / 115, 105, 115), // both gaining USD, ratio down
  ];
  expect(signalFor("usd-anchor", c as any)).toEqual([false, false, true, false]);
  expect(signalFor("usd-anchor", c.map(({ usdA: _a, usdB: _b, ...x }) => x) as any).some(Boolean)).toBe(false);
});

test("USD return follows Token A's dollars, not the ratio", () => {
  // BTC -5%, ETH -15%: ratio rises ~11.76% while the trade loses 5% in USD.
  const c = [usdCandle(0, 1, 100, 100), usdCandle(1, 1, 100, 100), usdCandle(2, 95 / 85, 95, 85), usdCandle(3, 95 / 85, 95, 85)];
  const r = runBacktestFromSignals(c as any, [[true, true, false, false]]);
  expect(r.trades).toHaveLength(1);
  expect(r.trades[0]!.pct).toBeCloseTo(11.76, 1);
  expect(r.trades[0]!.usdPct).toBeCloseTo(-5);
  expect(r.stats.usdReturn).toBeCloseTo(-5);
  expect(r.stats.usdBasket).toBeCloseTo(-10);
});

test("USD figures are blank without USD quotes, and USD Anchor counts as a backtest rule", () => {
  const plain = Array.from({ length: 5 }, (_, i) => ({ time: i, open: 1, high: 1, low: 1, close: 1, volume: 1 }));
  const r = runBacktestFromSignals(plain as any, [[true, true, false, false, false]]);
  expect(r.trades[0]!.usdPct).toBeNull();
  expect(r.stats.usdReturn).toBeNull();
  const c = [usdCandle(0, 1, 100, 100), usdCandle(1, 1.1, 110, 100), usdCandle(2, 1.2, 120, 100), usdCandle(3, 1.3, 130, 100)];
  expect(runBacktest(c as any, ["usd-anchor"]).trades).toHaveLength(1);
});

import { stopAtr, stopConfig, stopLabel } from "./stop-levels";
test("stop levels: Tight is 1 ATR, Basic 2 ATR, Risky 4 ATR below the close", () => {
  const bar = (i: number, v: number) => ({ time: i, open: v, high: v + 1, low: v - 1, close: v, volume: 1 });
  const c = [bar(0, 100), bar(1, 100), bar(2, 120), bar(3, 140), { time: 4, open: 140, high: 141, low: 100, close: 101, volume: 1 }, bar(5, 101)];
  const atr = c.map(() => 5);
  const exit = (level: number | boolean) => runBacktestFromSignals(c as any, [c.map(() => true)], level, atr).trades[0]!;
  expect(exit(1).stopPath[0]!.price).toBe(95);
  expect(exit(2).stopPath[0]!.price).toBe(90);
  expect(exit(4).stopPath[0]!.price).toBe(80);
  // After the close of 140 the stop trails 5, 10 and 20 below it.
  expect(exit(1).exit).toBe(135);
  expect(exit(2).exit).toBe(130);
  expect(exit(4).exit).toBe(120);
  expect(exit(true).exit).toBe(135);
});

test("stop levels: names, the original on/off switch and the saved form", () => {
  expect([stopLabel(1), stopLabel(2), stopLabel(4), stopLabel(0)]).toEqual(["Tight", "Basic", "Risky", null]);
  expect([stopAtr(true), stopAtr(false), stopAtr("basic"), stopAtr("risky"), stopAtr(3)]).toEqual([1, 0, 2, 4, 0]);
  expect([stopConfig(1), stopConfig("tight"), stopConfig(2), stopConfig(4), stopConfig("off")]).toEqual([true, true, 2, 4, false]);
});
