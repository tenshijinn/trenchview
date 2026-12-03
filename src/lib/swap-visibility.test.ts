import { describe, expect, it } from "vitest";
import { canShowSwap, type PreparedSwap } from "./swap-visibility";

const popcat = "popcat";
const wif = "dogwifcoin";
const verified: PreparedSwap = {
  pair: JSON.stringify([popcat, wif]),
  actionUrl: "https://trenchview.app/api/public/actions/swap/verified-input/verified-output",
  inputMint: "verified-input",
  outputMint: "verified-output",
  error: null,
};

describe("chart swap visibility", () => {
  it("shows Swap only after both selected Solana assets are verified", () => {
    expect(canShowSwap(popcat, wif, null)).toBe(false);
    expect(canShowSwap(popcat, wif, verified)).toBe(true);
  });
  it("hides Swap for non-Solana pairs or failed verification", () => {
    expect(canShowSwap("ritual", "memecoin-2", { pair: JSON.stringify(["ritual", "memecoin-2"]), actionUrl: null, inputMint: null, outputMint: null, error: "Both assets need verified Solana token addresses to swap." })).toBe(false);
    expect(canShowSwap(popcat, wif, { ...verified, error: "Jupiter is busy" })).toBe(false);
    expect(canShowSwap("hl:perp:SOL", wif, { ...verified, pair: JSON.stringify(["hl:perp:SOL", wif]) })).toBe(false);
  });
  it("hides a previous pair's result immediately when the assets change", () => {
    expect(canShowSwap("bitcoin", wif, verified)).toBe(false);
    expect(canShowSwap(wif, popcat, verified)).toBe(false);
    expect(canShowSwap(undefined, wif, verified)).toBe(false);
    expect(canShowSwap(popcat, popcat, { ...verified, pair: JSON.stringify([popcat, popcat]) })).toBe(false);
  });
});