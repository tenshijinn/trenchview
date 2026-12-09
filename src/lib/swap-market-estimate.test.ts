import { describe, expect, it } from "vitest";
import { swapMarketEstimate } from "./swap-market-estimate";

describe("indicative swap market estimate", () => {
  it("converts 3 input tokens using their own USD prices", () => {
    expect(swapMarketEstimate("3", 0.02, 0.15)).toBeCloseTo(0.4);
  });
  it("updates when the amount or either selected asset price changes", () => {
    expect(swapMarketEstimate("6", 0.02, 0.15)).toBeCloseTo(0.8);
    expect(swapMarketEstimate("3", 0.04, 0.15)).toBeCloseTo(0.8);
    expect(swapMarketEstimate("3", 0.02, 0.3)).toBeCloseTo(0.2);
  });
  it("leaves the estimate unavailable when a price is missing or invalid", () => {
    for (const price of [undefined, null, 0, -1, Infinity, NaN]) {
      expect(swapMarketEstimate("3", price, 1)).toBeNull();
      expect(swapMarketEstimate("3", 1, price)).toBeNull();
    }
  });
  it("rejects empty, zero, negative, malformed and overflowing amounts", () => {
    for (const amount of ["", "0", "-3", "abc", "3.4.5", "9".repeat(400)]) {
      expect(swapMarketEstimate(amount, 1, 1)).toBeNull();
    }
    expect(swapMarketEstimate("3", Number.MAX_VALUE, Number.MIN_VALUE)).toBeNull();
  });
});