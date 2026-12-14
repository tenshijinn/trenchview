import { describe, expect, it } from "vitest";
import { MEMBERSHIP_MONTHLY_USD, PLAN_ROWS, TOTAL_ESTIMATED_WORTH_USD } from "./pricing-offer";

const row = (name: string) => PLAN_ROWS.find((r) => r.name === name);

describe("membership offer", () => {
  it("keeps membership at $15 per month", () => {
    expect(MEMBERSHIP_MONTHLY_USD).toBe(15);
  });
  it("totals estimated feature values without double-counting competitor plans", () => {
    expect(TOTAL_ESTIMATED_WORTH_USD).toBe(125);
    expect(PLAN_ROWS.map((r) => r.worth)).toEqual([15, 25, 20, 20, 20, 5, 5, 10, 5, 0, 0]);
  });
  it("assigns no paid subscription value to free venue access", () => {
    expect(row("DEX swap links & Hyperliquid trade insights")?.worth).toBe(0);
  });
  it("limits free community calls and sharing to the top three gainers", () => {
    expect(row("Community feed, calls & chart sharing")?.free).toBe("✅ Top 3 Gainers Only");
  });
  it("marks only wallet tracking and chart news as beta", () => {
    expect(PLAN_ROWS.filter((r) => r.beta).map((r) => r.name)).toEqual([
      "Solana wallet tracking",
      "Token news on the chart",
    ]);
  });
  it("keeps signals, agents and the watchlist off the free plan", () => {
    expect(PLAN_ROWS.filter((r) => r.free === null).map((r) => r.name)).toEqual([
      "Email, Telegram & webhook signals",
      "AI agent access & bot-ready data",
      "Saved-pair watchlist",
    ]);
  });
});
