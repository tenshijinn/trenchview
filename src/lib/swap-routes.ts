import { NATIVE, evmChain } from "./swap-evm";

/** Swap routes are config-driven so more DEXs or Blinks can be added without touching the card. */
export type SwapRouteId = "blink" | "jupiter" | "raydium" | "uniswap" | "oneinch";
export type SwapFamily = "solana" | "evm";
export type SwapRoute = {
  id: SwapRouteId;
  name: string;
  kind: "wallet" | "dex";
  family: SwapFamily;
  /** DEX swap page for the exact token pair; Blink uses the separately prepared Action URL. EVM routes also need the chain. */
  link?: (input: string, output: string, options?: { chain?: string | null; amount?: string }) => string | null;
};

const WRAPPED_SOL = "So11111111111111111111111111111111111111112";
const raydiumMint = (mint: string) => (mint === WRAPPED_SOL ? "sol" : mint);
const ONEINCH_NATIVE = "0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee";

export const SWAP_ROUTES: readonly SwapRoute[] = [
  { id: "blink", name: "Blink", kind: "wallet", family: "solana" },
  { id: "jupiter", name: "Jupiter", kind: "dex", family: "solana", link: (input, output) => `https://jup.ag/swap?sell=${encodeURIComponent(input)}&buy=${encodeURIComponent(output)}` },
  { id: "raydium", name: "Raydium", kind: "dex", family: "solana", link: (input, output) => `https://raydium.io/swap/?inputMint=${encodeURIComponent(raydiumMint(input))}&outputMint=${encodeURIComponent(raydiumMint(output))}` },
  {
    id: "uniswap", name: "Uniswap", kind: "dex", family: "evm",
    link: (input, output, options) => {
      const chain = evmChain(options?.chain);
      if (!chain) return null;
      const token = (value: string) => (value === NATIVE ? "NATIVE" : value);
      const url = new URL("https://app.uniswap.org/swap");
      url.searchParams.set("chain", chain.uniswap);
      url.searchParams.set("inputCurrency", token(input));
      url.searchParams.set("outputCurrency", token(output));
      if (options?.amount) { url.searchParams.set("exactAmount", options.amount); url.searchParams.set("exactField", "input"); }
      return url.toString();
    },
  },
  {
    id: "oneinch", name: "1inch", kind: "dex", family: "evm",
    link: (input, output, options) => {
      const chain = evmChain(options?.chain);
      if (!chain) return null;
      const token = (value: string) => (value === NATIVE ? ONEINCH_NATIVE : value.toLowerCase());
      return `https://1inch.com/swap?src=${chain.chainId}:${token(input)}&dst=${chain.chainId}:${token(output)}`;
    },
  },
];

export const routesFor = (family: SwapFamily): SwapRoute[] => SWAP_ROUTES.filter((route) => route.family === family);

/** Estimated amount received per route; null when a route has no quote. The Blink is TrenchView's Jupiter transaction, so it shares Jupiter's quote. */
export type RouteAmounts = Record<SwapRouteId, string | null>;

export function routeAmounts(quote: { jupiter: string | null; raydium: string | null } | null): RouteAmounts {
  return { blink: quote?.jupiter ?? null, jupiter: quote?.jupiter ?? null, raydium: quote?.raydium ?? null, uniswap: null, oneinch: null };
}

const received = (amounts: RouteAmounts, id: SwapRouteId) => {
  const amount = amounts[id] === null ? -1 : Number(amounts[id]);
  return Number.isFinite(amount) ? amount : -1;
};

/**
 * Cheapest first: the route that pays out the most Token B (fees and price impact are already inside each quote) leads,
 * routes without a quote go last, and ties keep the configured order so the prepared Blink stays ahead of Jupiter.
 */
export function sortRoutes(routes: readonly SwapRoute[], amounts: RouteAmounts): SwapRoute[] {
  return routes
    .map((route, index) => ({ route, index, amount: received(amounts, route.id) }))
    .sort((a, b) => b.amount - a.amount || a.index - b.index)
    .map((entry) => entry.route);
}

/**
 * The best route pays out the most Token B. The external Blink needs a prepared Action URL, not a detected wallet; ties keep list order. Without quotes the first usable route is the default.
 */
export function bestRoute(amounts: RouteAmounts, blinkAvailable: boolean, family: SwapFamily = "solana"): SwapRouteId {
  const usable = routesFor(family).filter((route) => route.kind !== "wallet" || blinkAvailable);
  const best = sortRoutes(usable, amounts)[0];
  return best?.id ?? "jupiter";
}

/** A manual pick holds only while that route can still be used; otherwise the card returns to the best route. */
export function selectRoute(amounts: RouteAmounts, blinkAvailable: boolean, manual: SwapRouteId | null, family: SwapFamily = "solana"): { selected: SwapRouteId; best: SwapRouteId; manual: boolean } {
  const best = bestRoute(amounts, blinkAvailable, family);
  const quoted = Object.values(amounts).some((amount) => amount !== null);
  const inFamily = manual !== null && routesFor(family).some((route) => route.id === manual);
  const allowed = manual !== null && inFamily && (manual !== "blink" || blinkAvailable) && (!quoted || amounts[manual] !== null);
  return allowed && manual !== best ? { selected: manual, best, manual: true } : { selected: best, best, manual: false };
}
