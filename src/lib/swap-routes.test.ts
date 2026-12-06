import { describe, expect, it } from "vitest";
import { SWAP_ROUTES, bestRoute, routeAmounts, selectRoute } from "./swap-routes";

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
});
