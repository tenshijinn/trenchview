import { describe, expect, it } from "vitest";
import { SWAP_ROUTES, bestRoute, routeAmounts, routesFor, selectRoute, sortRoutes } from "./swap-routes";
import { evmPair } from "./swap-evm";

const SOL = "So11111111111111111111111111111111111111112";
const JUP = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";

describe("swap route picker", () => {
  it("auto-picks the route that pays out the most", () => {
    expect(bestRoute(routeAmounts({ jupiter: "12.9", raydium: "13.1" }), true)).toBe("raydium");
    expect(bestRoute(routeAmounts({ jupiter: "13.2", raydium: "13.1" }), false)).toBe("jupiter");
  });
  it("prefers the Blink on a tie, but only when an Action was prepared", () => {
    expect(bestRoute(routeAmounts({ jupiter: "13.2", raydium: "13.1" }), true)).toBe("blink");
    expect(bestRoute(routeAmounts({ jupiter: "13.2", raydium: "13.2" }), false)).toBe("jupiter");
  });
  it("allows Blink without installed-wallet detection when its Action is prepared", () => {
    expect(selectRoute(routeAmounts(null), true, "blink").selected).toBe("blink");
  });
  it("leaves out routes without a quote", () => {
    expect(bestRoute(routeAmounts({ jupiter: null, raydium: "5" }), true)).toBe("raydium");
    expect(bestRoute(routeAmounts(null), false)).toBe("jupiter");
    expect(bestRoute(routeAmounts(null), true)).toBe("blink");
  });
  it("keeps a manual pick until that route becomes unusable", () => {
    const amounts = routeAmounts({ jupiter: "13.2", raydium: "13.1" });
    expect(selectRoute(amounts, true, "raydium")).toEqual({ selected: "raydium", best: "blink", manual: true });
    expect(selectRoute(amounts, false, "blink")).toEqual({ selected: "jupiter", best: "jupiter", manual: false });
    expect(selectRoute(routeAmounts({ jupiter: "13.2", raydium: null }), true, "raydium")).toEqual({ selected: "blink", best: "blink", manual: false });
    expect(selectRoute(amounts, true, "blink").manual).toBe(false);
  });
  it("builds DEX links from the exact mints, never tickers", () => {
    const link = (id: string) => SWAP_ROUTES.find((route) => route.id === id)?.link?.(SOL, JUP);
    expect(link("jupiter")).toBe(`https://jup.ag/swap?sell=${SOL}&buy=${JUP}`);
    expect(link("raydium")).toBe(`https://raydium.io/swap/?inputMint=sol&outputMint=${JUP}`);
    expect(link("blink")).toBeUndefined();
  });
  it("lists the cheapest route first: most received leads, unquoted routes last, ties keep Blink ahead", () => {
    const ids = (quote: { jupiter: string | null; raydium: string | null } | null) => sortRoutes(routesFor("solana"), routeAmounts(quote)).map((route) => route.id);
    expect(ids({ jupiter: "12.9", raydium: "13.1" })).toEqual(["raydium", "blink", "jupiter"]);
    expect(ids({ jupiter: "13.2", raydium: "13.1" })).toEqual(["blink", "jupiter", "raydium"]);
    expect(ids({ jupiter: null, raydium: "5" })).toEqual(["raydium", "blink", "jupiter"]);
    expect(ids(null)).toEqual(["blink", "jupiter", "raydium"]);
  });
  it("offers Uniswap and 1inch for EVM pairs, on the chain both exact listings share", () => {
    const usdc = { id: "usd-coin", platforms: { ethereum: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", base: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", solana: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" } };
    const aero = { id: "aerodrome-finance", platforms: { base: "0x940181a94A35A4569E4529A3CDfB74e38FD98631" } };
    const eth = { id: "ethereum", platforms: {} };
    expect(routesFor("evm").map((route) => route.id)).toEqual(["uniswap", "oneinch"]);
    expect(selectRoute(routeAmounts(null), false, null, "evm").selected).toBe("uniswap");
    expect(selectRoute(routeAmounts(null), false, "jupiter", "evm").selected).toBe("uniswap");
    const pair = evmPair(aero, "aerodrome-finance", usdc, "usd-coin");
    expect(pair).toEqual({ chain: "base", input: aero.platforms.base, output: usdc.platforms.base });
    const link = (id: string, input: string, output: string, chain: string) => SWAP_ROUTES.find((route) => route.id === id)?.link?.(input, output, { chain, amount: "2.5" });
    expect(link("uniswap", pair!.input, pair!.output, pair!.chain)).toBe(`https://app.uniswap.org/swap?chain=base&inputCurrency=${aero.platforms.base}&outputCurrency=${usdc.platforms.base}&exactAmount=2.5&exactField=input`);
    expect(link("oneinch", pair!.input, pair!.output, pair!.chain)).toBe(`https://1inch.com/swap?src=8453:${aero.platforms.base.toLowerCase()}&dst=8453:${usdc.platforms.base.toLowerCase()}`);
    // ETH is the chain's own coin, so it has no contract address.
    expect(evmPair(eth, "ethereum", usdc, "usd-coin")).toEqual({ chain: "ethereum", input: "native", output: usdc.platforms.ethereum });
    expect(link("uniswap", "native", usdc.platforms.ethereum, "ethereum")).toContain("chain=mainnet&inputCurrency=NATIVE");
    expect(link("oneinch", "native", usdc.platforms.ethereum, "ethereum")).toContain("src=1:0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee&dst=1:");
    // A mismatched listing id or no shared chain gives no pair; an unknown chain gives no link.
    expect(evmPair({ ...aero, id: "other" }, "aerodrome-finance", usdc, "usd-coin")).toBeNull();
    expect(evmPair(aero, "aerodrome-finance", { id: "uniswap", platforms: { ethereum: "0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984" } }, "uniswap")).toBeNull();
    expect(link("uniswap", pair!.input, pair!.output, "solana")).toBeNull();
  });
});
