import { describe, expect, it } from "vitest";
import { MEMBERSHIP_MONTHLY_USD, OFFER_FEATURES, TOTAL_ESTIMATED_WORTH_USD } from "./pricing-offer";

describe("membership offer arithmetic", () => {
  it("keeps membership at $15 per month", () => {
    expect(MEMBERSHIP_MONTHLY_USD).toBe(15);
  });
  it("totals estimated feature values without double-counting competitor plans", () => {
    expect(TOTAL_ESTIMATED_WORTH_USD).toBe(125);
    expect(OFFER_FEATURES.map((f) => f.worth)).toEqual([15, 25, 20, 20, 20, 5, 5, 10, 5, 0]);
  });
  it("assigns no paid subscription value to free venue access", () => {
    const venue = OFFER_FEATURES.find(
      (f) => f.name === "DEX swap links & Hyperliquid trade insights",
    );
    expect(venue?.worth).toBe(0);
  });
});
