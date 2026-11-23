import { describe, expect, it } from "vitest";
import { binanceInterval, parseKlines, priceMatches } from "./binance-history.server";

describe("binance history", () => {
  it("uses 5-minute candles for the 5m/15m window", () => {
    expect(binanceInterval("1")).toBe("5m");
    expect(binanceInterval("7")).toBe("1h");
    expect(binanceInterval("90")).toBe("4h");
    expect(binanceInterval("730")).toBe("1d");
  });
  it("rejects a same-ticker coin whose price differs", () => {
    expect(priceMatches(0.0918, 0.092)).toBe(true);
    expect(priceMatches(5.2, 0.092)).toBe(false);
    expect(priceMatches(1, null)).toBe(false);
  });
  it("parses close price and USDT volume", () => {
    const s = parseKlines([[0, "1", "1", "1", "0.5", "10", 299999, "5"]]);
    expect(s.prices).toEqual([[300000, 0.5]]);
    expect(s.volumes).toEqual([[300000, 5]]);
  });
});
