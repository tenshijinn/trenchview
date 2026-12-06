import { describe, expect, it } from "vitest";
import { feeApr, feePercent, lpSeries, lpStats, parseLpId, turnover } from "./lp";

describe("LP maths", () => {
  it("computes fee APR as 24h volume x fee x 365 / TVL", () => {
    // $1m volume at 0.3% on $10m TVL: 3,000 / 10,000,000 x 365 = 10.95%
    expect(feeApr({ volume24h: 1_000_000, tvl: 10_000_000, feePct: 0.3 })).toBeCloseTo(10.95, 6);
    expect(turnover({ volume24h: 1_000_000, tvl: 10_000_000 })).toBeCloseTo(0.1, 9);
  });

  it("reports no fee APR when the fee tier or TVL is unknown", () => {
    expect(feeApr({ volume24h: 1_000_000, tvl: 10_000_000, feePct: null })).toBeNull();
    expect(feeApr({ volume24h: 1_000_000, tvl: 0, feePct: 0.3 })).toBeNull();
    expect(feeApr({ volume24h: 1_000_000, tvl: null, feePct: 0.3 })).toBeNull();
  });

  it("reads the fee tier from the provider field or the pool name only", () => {
    expect(feePercent("0.05", "WETH / USDC")).toBe(0.05);
    expect(feePercent(null, "WETH / USDC 0.3%")).toBe(0.3);
    expect(feePercent(null, "SOL / USDC")).toBeNull();
  });

  it("keeps exact pool ids and rejects malformed ones", () => {
    expect(parseLpId("solana:Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE")).toEqual({ network: "solana", address: "Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE" });
    expect(parseLpId("solana")).toBeNull();
    expect(parseLpId("sol/../x:abc")).toBeNull();
    expect(parseLpId("eth:0xabc/ohlcv")).toBeNull();
  });

  it("derives volatility and range position from the pool's own closes", () => {
    const s = lpStats([100, 110, 100, 110, 100, 105]);
    expect(s?.low).toBe(100);
    expect(s?.high).toBe(110);
    expect(s?.position).toBeCloseTo(50, 9);
    expect(s?.volatility).toBeGreaterThan(0);
    expect(lpStats([100, 100, 100, 100, 100])?.volatility).toBe(0);
    expect(lpStats([1, 2])).toBeNull();
  });

  it("uses candle closes and skips empty rows", () => {
    expect(lpSeries([[10, 1, 2, 0.5, 1.5, 300], [20, 1, 1, 1, 0, 5]])).toEqual({ prices: [[10_000, 1.5]], volumes: [[10_000, 300]] });
  });
});
