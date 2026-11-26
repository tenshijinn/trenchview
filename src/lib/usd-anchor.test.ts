import { describe, expect, it } from "vitest";
import { usdAnchor } from "./usd-anchor";
import { buildRatio } from "./market";
import type { Candle } from "./indicators";

const candle = (time: number, usdA: number, usdB: number): Candle => ({
  time, usdA, usdB, open: usdA / usdB, high: usdA / usdB,
  low: usdA / usdB, close: usdA / usdB, volume: 0,
});

describe("USD Anchor", () => {
  it("uses a 50/50 basket of normalized prices, not raw USD averages", () => {
    const last = usdAnchor([candle(0, 10000, 100), candle(300, 11000, 120)]).at(-1);
    expect(last?.value).toBeCloseTo(115);
    expect(last?.basketReturn).toBeCloseTo(15);
  });
  it("flags BTC -5% / ETH -15% despite a rising ratio", () => {
    const last = usdAnchor([candle(0, 100, 100), candle(300, 95, 85)]).at(-1);
    expect(last?.ratioReturn).toBeCloseTo(11.76470588);
    expect(last?.basketReturn).toBeCloseTo(-10);
    expect(last?.expansion).toBe(false);
    expect(last?.state).toBe("Both losing USD");
  });
  it("turns green for A +15% / B +5%, even below the basket line", () => {
    const last = usdAnchor([candle(0, 100, 100), candle(300, 115, 105)]).at(-1);
    expect(last?.basketReturn).toBeCloseTo(10);
    expect(last?.ratioReturn).toBeCloseTo(9.52380952);
    expect(last?.expansion).toBe(true);
  });
  it("does not label mixed USD returns as both gaining", () => {
    const last = usdAnchor([candle(0, 100, 100), candle(300, 120, 95)]).at(-1);
    expect(last?.basketReturn).toBeCloseTo(7.5);
    expect(last?.state).toBe("Mixed USD performance");
    expect(last?.expansion).toBe(false);
  });
  it("keeps the same basket return when the pair is reversed", () => {
    const ab = usdAnchor([candle(0, 100, 200), candle(300, 115, 210)]).at(-1);
    const ba = usdAnchor([candle(0, 200, 100), candle(300, 210, 115)]).at(-1);
    expect(ab?.basketReturn).toBeCloseTo(10);
    expect(ba?.basketReturn).toBeCloseTo(10);
    expect(ba?.expansion).toBe(false);
  });
  it("does not manufacture missing USD history", () => {
    const { usdA: _a, usdB: _b, ...missing } = candle(0, 100, 100);
    expect(usdAnchor([missing, candle(300, 110, 105)])).toEqual([]);
    expect(usdAnchor([candle(0, 100, 0)])).toEqual([]);
  });
  it("carries the final aligned USD quotes from each real candle bucket, never future prices", () => {
    const a = { prices: [[0, 100], [300000, 110], [600000, 120]] as [number, number][], volumes: [] };
    const b = { prices: [[0, 200], [450000, 220], [600000, 240]] as [number, number][], volumes: [] };
    const candles = buildRatio(a, b, 300);
    expect(candles[1]?.time).toBe(300);
    expect(candles[1]?.usdTime).toBe(450);
    expect(candles[1]?.usdA).toBe(110);
    expect(candles[1]?.usdB).toBe(220);
    expect(candles[1]?.close).toBe(0.5);
    expect(usdAnchor(candles)[1]?.basketReturn).toBeCloseTo(10);
  });
});