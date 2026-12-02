import { describe, expect, it } from "vitest";
import { blinkUrl, solanaMint, swapActionUrl } from "./swap-blink";

const sol = "So11111111111111111111111111111111111111112";
const usdc = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const provider = "https://swap.example.org/actions/{inputMint}-{outputMint}";
describe("deep-link-only swaps", () => {
  it("preserves the exact ordered pair and dynamically supplied amount", () => {
    const action = swapActionUrl(provider, sol, usdc, "0.25");
    expect(action).toBe(`https://swap.example.org/actions/${sol}-${usdc}?amount=0.25`);
    expect(new URL(blinkUrl(action)).searchParams.get("action")).toBe(`solana-action:${action}`);
    expect(swapActionUrl(provider, usdc, sol)).toContain(`${usdc}-${sol}`);
  });
  it("resolves exact CoinGecko IDs without symbol or wrapped-asset remapping", () => {
    expect(solanaMint({ id: "solana" }, "solana")).toBe(sol);
    expect(solanaMint({ id: "usd-coin", platforms: { solana: usdc } }, "usd-coin")).toBe(usdc);
    expect(solanaMint({ id: "usd-coin", platforms: { solana: usdc } }, "synthetic-usdc")).toBeNull();
    expect(solanaMint({ id: "bitcoin", platforms: {} }, "bitcoin")).toBeNull();
    expect(solanaMint({ id: "hl:perp:SOL", platforms: { solana: sol } }, "hl:perp:SOL")).toBeNull();
  });
  it("rejects invalid amounts, duplicate mints and unsafe or symbol-based providers", () => {
    for (const amount of ["0", "-1", "NaN", "Infinity", "1e1000"]) expect(() => swapActionUrl(provider, sol, usdc, amount)).toThrow();
    expect(() => swapActionUrl(provider, sol, sol)).toThrow();
    expect(() => swapActionUrl("http://swap.example.org/{inputMint}/{outputMint}", sol, usdc)).toThrow();
    expect(() => swapActionUrl("https://swap.example.org/SOL-USDC", sol, usdc)).toThrow();
  });
});