import { describe, expect, it } from "vitest";
import { BOT_USER_AGENT, chartKind, isAnalyticsEvent, isInternalHost } from "./analytics-events";

describe("activity counting rules", () => {
  it("only accepts events from the central list", () => {
    expect(isAnalyticsEvent("chart_opened")).toBe(true);
    expect(isAnalyticsEvent("made_up")).toBe(false);
    expect(isAnalyticsEvent("toString")).toBe(false);
  });

  it("treats previews and local testing as internal, the live site as customers", () => {
    for (const host of ["localhost:8080", "id-preview--abc.lovable.app", "project--abc-dev.lovable.app", "abc.lovableproject.com"]) expect(isInternalHost(host)).toBe(true);
    for (const host of ["trenchview.app", "www.trenchview.app", "token-swim-lane.lovable.app"]) expect(isInternalHost(host)).toBe(false);
  });

  it("leaves out known bots and automated browsers", () => {
    expect(BOT_USER_AGENT.test("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(BOT_USER_AGENT.test("Mozilla/5.0 HeadlessChrome/120")).toBe(true);
    expect(BOT_USER_AGENT.test("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1")).toBe(false);
  });

  it("classifies charts by what is compared", () => {
    const sol = { id: "solana", name: "Solana" }, amd = { id: "amd-xstock", name: "AMD xStock" }, nvda = { id: "nvidia-xstock", name: "NVIDIA xStock" };
    expect(chartKind(sol, { id: "usd-coin" }, false)).toBe("token_token");
    expect(chartKind(sol, amd, false)).toBe("token_stock");
    expect(chartKind(amd, nvda, false)).toBe("stock_stock");
    expect(chartKind(sol, amd, true)).toBe("lp_lp");
  });
});
