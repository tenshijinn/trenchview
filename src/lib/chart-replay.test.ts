import { describe, expect, it } from "vitest";
import { clipPlan, cutCandles, fitClipSize, replayIndex, X_LIMITS } from "./chart-replay";
import { runBacktest } from "./backtest";
import type { Candle } from "./indicators";

const candles: Candle[] = Array.from({ length: 400 }, (_, i) => {
  const close = 100 + Math.sin(i / 9) * 20 + i * 0.05;
  return { time: 1_700_000_000 + i * 86400, open: close - 1, high: close + 2, low: close - 2, close, volume: 1000 };
});

describe("candle replay", () => {
  it("shows only candles up to the chosen one", () => {
    const cut = cutCandles(candles, candles[120]!.time);
    expect(cut).toHaveLength(121);
    expect(cut.at(-1)).toBe(candles[120]);
    expect(replayIndex(candles, candles[120]!.time + 5)).toBe(120);
  });

  it("shows everything when no candle is chosen and never hides the whole chart", () => {
    expect(cutCandles(candles, null)).toBe(candles);
    expect(replayIndex(candles, 0)).toBe(1);
    expect(replayIndex(candles, Number.MAX_SAFE_INTEGER)).toBe(candles.length - 1);
  });

  it("PnL during replay uses only the revealed candles and ends on the full backtest", () => {
    const full = runBacktest(candles, ["ema"], 0).stats.totalReturn;
    const returns = [150, 250, 399].map((i) => runBacktest(cutCandles(candles, candles[i]!.time), ["ema"], 0).stats.totalReturn);
    expect(returns[2]).toBe(full);
    expect(returns[0]).toBe(runBacktest(candles.slice(0, 151), ["ema"], 0).stats.totalReturn);
    expect(new Set(returns).size).toBeGreaterThan(1);
  });
});

describe("clips saved for X", () => {
  it.each([3, 120, 730, 5000, 50_000])("a %i-candle video stays inside X's length limit and ends on the last candle", (count) => {
    const plan = clipPlan(count, "mp4");
    expect(plan.seconds).toBeLessThanOrEqual(X_LIMITS.videoSeconds);
    expect(plan.offsets[0]).toBe(0);
    expect(plan.offsets.at(-1)).toBe(count - 1);
  });

  it.each([3, 120, 730, 5000, 50_000])("a %i-candle GIF stays inside X's frame limit and ends on the last candle", (count) => {
    const plan = clipPlan(count, "gif");
    expect(plan.offsets.length).toBeLessThanOrEqual(X_LIMITS.gifFrames);
    expect(plan.offsets.at(-1)).toBe(count - 1);
  });

  it("sizes frames inside X's dimensions with even sides", () => {
    const size = fitClipSize(2011, 1003, 1280, X_LIMITS.videoMaxHeight);
    expect(size.width).toBeLessThanOrEqual(1280);
    expect(size.height).toBeLessThanOrEqual(X_LIMITS.videoMaxHeight);
    expect(size.width % 2).toBe(0);
    expect(size.height % 2).toBe(0);
  });
});
