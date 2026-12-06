/** Swap routes are config-driven so more DEXs or Blinks can be added without touching the card. */
export type SwapRouteId = "blink" | "jupiter" | "raydium";
export type SwapRoute = {
  id: SwapRouteId;
  name: string;
  kind: "wallet" | "dex";
  /** DEX swap page for the exact mint pair; wallet routes sign in place and have no link. */
  link?: (inputMint: string, outputMint: string) => string;
};

const WRAPPED_SOL = "So11111111111111111111111111111111111111112";
const raydiumMint = (mint: string) => (mint === WRAPPED_SOL ? "sol" : mint);

export const SWAP_ROUTES: readonly SwapRoute[] = [
  { id: "blink", name: "Blink", kind: "wallet" },
  { id: "jupiter", name: "Jupiter", kind: "dex", link: (input, output) => `https://jup.ag/swap?sell=${encodeURIComponent(input)}&buy=${encodeURIComponent(output)}` },
  { id: "raydium", name: "Raydium", kind: "dex", link: (input, output) => `https://raydium.io/swap/?inputMint=${encodeURIComponent(raydiumMint(input))}&outputMint=${encodeURIComponent(raydiumMint(output))}` },
];

/** Estimated amount received per route; null when a route has no quote. The Blink is TrenchView's Jupiter transaction, so it shares Jupiter's quote. */
export type RouteAmounts = Record<SwapRouteId, string | null>;

export function routeAmounts(quote: { jupiter: string | null; raydium: string | null } | null): RouteAmounts {
  return { blink: quote?.jupiter ?? null, jupiter: quote?.jupiter ?? null, raydium: quote?.raydium ?? null };
}

/**
 * The best route pays out the most Token B. The Blink needs a detected wallet; ties keep list order,
 * so signing in place wins over a redirect. Without quotes the first usable route is the default.
 */
export function bestRoute(amounts: RouteAmounts, walletAvailable: boolean): SwapRouteId {
  const usable = SWAP_ROUTES.filter((route) => route.kind !== "wallet" || walletAvailable);
  let best: SwapRoute | undefined;
  let bestAmount = -1;
  for (const route of usable) {
    const amount = amounts[route.id] === null ? -1 : Number(amounts[route.id]);
    if (Number.isFinite(amount) && amount > bestAmount) { best = route; bestAmount = amount; }
  }
  return (bestAmount >= 0 ? best?.id : usable[0]?.id) ?? "jupiter";
}

/** A manual pick holds only while that route can still be used; otherwise the card returns to the best route. */
export function selectRoute(amounts: RouteAmounts, walletAvailable: boolean, manual: SwapRouteId | null): { selected: SwapRouteId; best: SwapRouteId; manual: boolean } {
  const best = bestRoute(amounts, walletAvailable);
  const quoted = Object.values(amounts).some((amount) => amount !== null);
  const allowed = manual !== null && (manual !== "blink" || walletAvailable) && (!quoted || amounts[manual] !== null);
  return allowed && manual !== best ? { selected: manual, best, manual: true } : { selected: best, best, manual: false };
}
