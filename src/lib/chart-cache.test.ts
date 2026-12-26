import { describe, expect, it } from "vitest";
import { chartCacheKey, readChartCache, writeChartCache, type ChartSnapshot } from "./chart-cache";

const snapshot: ChartSnapshot = {
  candles: [{ time: 1, open: 1, high: 2, low: 0.5, close: 1.5, volume: 10 }],
  sourceA: "coingecko",
  sourceB: "binance",
  delistedIds: [],
};

describe("recent chart cache", () => {
  it("returns a recent non-empty chart for the same pair and timeframe", () => {
    const key = chartCacheKey({ a: "a", b: "b", tf: "4h", range: "auto", deep: false, access: "free:anonymous" });
    expect(readChartCache(key)).toBeNull();
    writeChartCache(key, snapshot);
    expect(readChartCache(key)).toEqual(snapshot);
  });

  it("does not store an empty provider response", () => {
    const key = chartCacheKey({ a: "empty", b: "b", tf: "1d", range: "2y", deep: false, access: "free:anonymous" });
    writeChartCache(key, { ...snapshot, candles: [] });
    expect(readChartCache(key)).toBeNull();
  });

  it("separates ranges and account access", () => {
    const base = { a: "a", b: "b", tf: "1d", range: "2y", deep: false, access: "member:user-1" };
    expect(chartCacheKey(base)).not.toBe(chartCacheKey({ ...base, range: "auto" }));
    expect(chartCacheKey(base)).not.toBe(chartCacheKey({ ...base, access: "free:anonymous" }));
  });
});
