import { describe, expect, it } from "vitest";
import { fundingText, hyperTradeLinks, marketBadge, priceUsd, signedPct, type HyperMarket } from "./hyperliquid-trade";

const markets: HyperMarket[] = [
  { id: "hl:perp:SOL", coin: "SOL", kind: "perp", symbol: "SOL", price: 150 },
  { id: "hl:spot:@107", coin: "@107", kind: "spot", symbol: "HYPE", price: 30, chg: -1.5, volume: 2_000_000 },
  { id: "hl:perp:HYPE", coin: "HYPE", kind: "perp", symbol: "HYPE", price: 30.1 },
  { id: "hl:perp:xyz:HYPE", coin: "xyz:HYPE", kind: "perp", symbol: "xyz:HYPE", price: 30 },
  { id: "hl:perp:OLD", coin: "OLD", kind: "perp", symbol: "OLD", price: 0, delisted: true },
];

describe("Hyperliquid trade links", () => {
  it("offers spot first when the asset trades on spot, then its perp", () => {
    expect(hyperTradeLinks({ id: "hyperliquid", symbol: "hype", price: 30 }, markets)).toEqual([
      { kind: "spot", label: "HYPE/USDC", url: "https://app.hyperliquid.xyz/trade/HYPE/USDC", coin: "@107", price: 30, change: -1.5, volumeUsd: 2_000_000 },
      { kind: "perp", label: "HYPE-USD", url: "https://app.hyperliquid.xyz/trade/HYPE", coin: "HYPE", price: 30.1, change: null, volumeUsd: null },
    ]);
  });
  it("offers only the perp when there is no spot market", () => {
    expect(hyperTradeLinks({ id: "solana", symbol: "SOL", price: 151 }, markets).map((link) => link.kind)).toEqual(["perp"]);
  });
  it("never matches a shared ticker whose price is a different asset's, or an unknown price", () => {
    expect(hyperTradeLinks({ id: "sol-clone", symbol: "SOL", price: 0.02 }, markets)).toEqual([]);
    expect(hyperTradeLinks({ id: "solana", symbol: "SOL", price: null }, markets)).toEqual([]);
  });
  it("opens a Hyperliquid chart asset's own market and skips delisted ones", () => {
    expect(hyperTradeLinks({ id: "hl:perp:xyz:HYPE", symbol: "xyz:HYPE" }, markets)[0]).toEqual({ kind: "perp", label: "xyz:HYPE-USD", url: "https://app.hyperliquid.xyz/trade/xyz:HYPE", coin: "xyz:HYPE", price: 30, change: null, volumeUsd: null });
    expect(hyperTradeLinks({ id: "hl:perp:OLD", symbol: "OLD" }, markets)).toEqual([]);
  });
  it("shows hourly funding and its yearly rate with the sign longs pay", () => {
    expect(fundingText(0.00001)).toEqual({ hourly: "+0.0010%", apr: "+8.8%" });
    expect(fundingText(-0.0001)).toEqual({ hourly: "-0.0100%", apr: "-87.6%" });
  });
  it("labels the market type and formats its live price, change and premium", () => {
    expect(marketBadge({ kind: "spot", coin: "@107" })).toBe("Spot");
    expect(marketBadge({ kind: "perp", coin: "SOL" })).toBe("Perp");
    expect(marketBadge({ kind: "perp", coin: "xyz:MRVL" })).toBe("HIP-3 perp");
    expect(priceUsd(49970)).toBe("$49,970");
    expect(priceUsd(0.00001234)).toBe("$0.00001234");
    expect(signedPct(3.456)).toBe("+3.46%");
    expect(signedPct(-0.0003400748 * 100, 3)).toBe("-0.034%");
  });
});
