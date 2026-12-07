import { describe, expect, it } from "vitest";
import { HISTORY_RANGES, rangeAllowed, rangeFetchDays, resolveRange, sliceToRange } from "./history-range";
import { lpFeedFor } from "./lp";

const DAY = 86400;
const labels = (bucket: number, deep: boolean) => HISTORY_RANGES.filter((r) => rangeAllowed(r, bucket, deep)).map((r) => r.label);

describe("history ranges", () => {
  it("offers 1M to 2Y in normal mode and nothing deeper", () => {
    expect(labels(DAY, false)).toEqual(["1M", "3M", "6M", "1Y", "2Y"]);
    expect(resolveRange("5y", DAY, false)).toBeNull();
    expect(resolveRange("all", DAY, false)).toBeNull();
  });

  it("adds the deeper ranges in Tyranno Trenches mode", () => {
    expect(labels(DAY, true)).toEqual(["1M", "3M", "6M", "1Y", "2Y", "5Y", "All"]);
    expect(rangeFetchDays(resolveRange("5y", DAY, true)!, DAY)).toBe("max");
    expect(rangeFetchDays(resolveRange("all", 604800, true)!, 604800)).toBe("max");
  });

  it("limits intraday candles to the windows the feeds serve finely", () => {
    expect(labels(300, true)).toEqual([]);
    expect(labels(3600, true)).toEqual(["1M"]);
    expect(labels(14400, true)).toEqual(["1M", "3M"]);
  });

  it("reuses the existing stored windows", () => {
    expect(rangeFetchDays(resolveRange("6m", DAY, false)!, DAY)).toBe("365");
    expect(rangeFetchDays(resolveRange("2y", DAY, false)!, DAY)).toBe("730");
    expect(rangeFetchDays(resolveRange("3m", 14400, false)!, 14400)).toBe("90");
  });

  it("cuts candles to the chosen range and keeps everything for All and Auto", () => {
    const now = 1000 * DAY;
    const candles = [0, 600, 969, 971, 999].map((d) => ({ time: d * DAY }));
    expect(sliceToRange(candles, resolveRange("1m", DAY, false), now).map((c) => c.time / DAY)).toEqual([971, 999]);
    expect(sliceToRange(candles, resolveRange("all", DAY, true), now)).toHaveLength(5);
    expect(sliceToRange(candles, null, now)).toHaveLength(5);
  });

  it("picks the finest pool candles that still cover the range", () => {
    expect(lpFeedFor("1d", 86400, null)).toEqual({ unit: "hour", aggregate: 4 });
    expect(lpFeedFor("1d", 86400, 90)).toEqual({ unit: "hour", aggregate: 4 });
    expect(lpFeedFor("1d", 86400, 365)).toEqual({ unit: "day", aggregate: 1 });
    expect(lpFeedFor("1d", 86400, "max")).toEqual({ unit: "day", aggregate: 1 });
    expect(lpFeedFor("1h", 3600, 30)).toEqual({ unit: "hour", aggregate: 1 });
  });
});
