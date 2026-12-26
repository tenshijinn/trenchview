import { describe, expect, it } from "vitest";
import { actionOrigin, blinkUrl, fromBaseUnits, solanaMint, swapActionMetadata, swapActionUrl, toBaseUnits } from "./swap-blink";

const sol = "So11111111111111111111111111111111111111112";
const usdc = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const site = "https://trenchview.app";
describe("swap Blink links", () => {
  it("preserves the exact ordered pair and dynamically supplied amount", () => {
    const action = swapActionUrl(site, sol, usdc, "0.25");
    expect(action).toBe(`${site}/api/public/actions/swap/${sol}/${usdc}?amount=0.25`);
    expect(new URL(blinkUrl(action)).origin).toBe("https://spool-action.vercel.app");
    expect(new URL(blinkUrl(action)).searchParams.get("action")).toBe(`solana-action:${action}`);
    expect(swapActionUrl(site, usdc, sol)).toContain(`${usdc}/${sol}`);
  });
  it("resolves exact CoinGecko IDs without symbol or wrapped-asset remapping", () => {
    expect(solanaMint({ id: "solana" }, "solana")).toBe(sol);
    expect(solanaMint({ id: "usd-coin", platforms: { solana: usdc } }, "usd-coin")).toBe(usdc);
    expect(solanaMint({ id: "usd-coin", platforms: { solana: usdc } }, "synthetic-usdc")).toBeNull();
    expect(solanaMint({ id: "bitcoin", platforms: {} }, "bitcoin")).toBeNull();
    expect(solanaMint({ id: "hl:perp:SOL", platforms: { solana: sol } }, "hl:perp:SOL")).toBeNull();
  });
  it("rejects invalid amounts, duplicate mints and non-address or insecure targets", () => {
    for (const amount of ["0", "-1", "NaN", "Infinity", "1e1000"]) expect(() => swapActionUrl(site, sol, usdc, amount)).toThrow();
    expect(() => swapActionUrl(site, sol, sol)).toThrow();
    expect(() => swapActionUrl("http://trenchview.app", sol, usdc)).toThrow();
    expect(() => swapActionUrl(site, "SOL", "USDC")).toThrow();
  });
  it("points local and editor-preview hosts at the public site", () => {
    expect(actionOrigin("http://localhost:8080/_serverFn/x")).toBe(site);
    expect(actionOrigin("https://id-preview--abc.lovable.app/app")).toBe(site);
    expect(actionOrigin("https://www.trenchview.app/app")).toBe("https://www.trenchview.app");
  });
});

describe("swap Action amounts and metadata", () => {
  it("converts amounts to base units without rounding up", () => {
    expect(toBaseUnits("0.25", 9)).toBe("250000000");
    expect(toBaseUnits("1", 6)).toBe("1000000");
    expect(toBaseUnits("1.23456789", 6)).toBe("1234567");
    expect(toBaseUnits("0.0000001", 6)).toBeNull();
    expect(toBaseUnits("abc", 6)).toBeNull();
    expect(fromBaseUnits("7063595", 6)).toBe("7.063595");
    expect(fromBaseUnits("500", 6)).toBe("0.0005");
  });
  it("offers the card's amount as a one-tap button and always a free amount field", () => {
    const path = `/api/public/actions/swap/${sol}/${usdc}`;
    const base = { path, fallbackIcon: `${site}/favicon.png`, input: { symbol: "SOL", icon: null }, output: { symbol: "USDC", icon: null } };
    const preset = swapActionMetadata({ ...base, amount: "0.25", estimate: "17.6" });
    expect(preset.title).toBe("Swap SOL for USDC");
    expect(preset.links.actions.map((action) => action.href)).toEqual([`${path}?amount=0.25`, `${path}?amount={amount}`]);
    expect(preset.description).toContain("0.25 SOL ≈ 17.6 USDC");
    expect(swapActionMetadata(base).links.actions).toHaveLength(1);
    expect(swapActionMetadata(base).icon).toBe(`${site}/favicon.png`);
  });
});
