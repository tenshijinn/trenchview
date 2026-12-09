/** Hyperliquid markets that trade one exact chart asset against USD, with the page that opens each. */
export type HyperMarket = { id: string; coin: string; kind: "spot" | "perp"; symbol: string; price: number; delisted?: boolean };
/** Hourly funding as a fraction (positive: longs pay shorts); USD amounts; null when Hyperliquid did not publish it. */
export type PerpStats = { maxLeverage: number | null; funding: number | null; openInterestUsd: number | null; volumeUsd: number | null };
export type TradeLink = { kind: "spot" | "perp"; label: string; url: string; coin: string; stats?: PerpStats };

const TRADE = "https://app.hyperliquid.xyz/trade/";
const near = (price: number, reference: number | null | undefined, tolerance = 0.05) =>
  reference != null && reference > 0 && Math.abs(price / reference - 1) <= tolerance;

/** Spot pairs are listed as "PURR/USDC" or by index ("@107"); the trade page takes the token name over USDC. */
export function hyperTradeUrl(market: Pick<HyperMarket, "kind" | "coin" | "symbol">): string {
  if (market.kind === "perp") return TRADE + market.coin;
  return TRADE + (market.coin.includes("/") ? market.coin : `${market.symbol}/USDC`);
}

/**
 * A Hyperliquid chart asset opens its own market. Any other asset is matched by ticker only when the
 * market's live price is within 5% of the asset's own price, because tickers are shared by unrelated assets.
 * Spot comes first when it exists; one perp at most.
 */
export function hyperTradeLinks(asset: { id: string; symbol: string; price?: number | null }, markets: readonly HyperMarket[]): TradeLink[] {
  const live = markets.filter((market) => !market.delisted && market.price > 0);
  const own = asset.id.startsWith("hl:") ? live.find((market) => market.id === asset.id) : undefined;
  if (asset.id.startsWith("hl:") && !own) return [];
  const symbol = (own?.symbol ?? asset.symbol).toUpperCase();
  const reference = own?.price ?? asset.price;
  const match = (kind: "spot" | "perp") =>
    own?.kind === kind ? own : live.find((market) => market.kind === kind && !market.coin.includes(":") && market.symbol.toUpperCase() === symbol && near(market.price, reference));
  const links: TradeLink[] = [];
  const spot = match("spot");
  const perp = match("perp");
  if (spot) links.push({ kind: "spot", label: `${spot.symbol}/USDC`, url: hyperTradeUrl(spot), coin: spot.coin });
  if (perp) links.push({ kind: "perp", label: `${perp.coin}-USD`, url: hyperTradeUrl(perp), coin: perp.coin });
  return links;
}

/** Funding is paid hourly on Hyperliquid; APR is the hourly rate × 24 × 365, shown as a percentage. */
export function fundingText(hourly: number): { hourly: string; apr: string } {
  const pct = (value: number, digits: number) => `${value > 0 ? "+" : ""}${value.toFixed(digits)}%`;
  return { hourly: pct(hourly * 100, 4), apr: pct(hourly * 100 * 24 * 365, 1) };
}

export function compactUsd(value: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 }).format(value);
}
