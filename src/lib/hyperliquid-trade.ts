/** Hyperliquid markets that trade one exact chart asset against USD, with the page that opens each. */
export type HyperMarket = { id: string; coin: string; kind: "spot" | "perp"; symbol: string; price: number; chg?: number | null; volume?: number | null; delisted?: boolean };
/** Hourly funding and mark-vs-oracle premium as fractions (positive funding: longs pay shorts); USD amounts; null when Hyperliquid did not publish it. */
export type PerpStats = { maxLeverage: number | null; funding: number | null; premium: number | null; openInterestUsd: number | null; volumeUsd: number | null };
/** `price` is Hyperliquid's own mark price for that market, `change` its 24h move in percent. */
export type TradeLink = { kind: "spot" | "perp"; label: string; url: string; coin: string; price: number; change: number | null; volumeUsd: number | null; stats?: PerpStats };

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
  const live24h = (market: HyperMarket) => ({ price: market.price, change: market.chg ?? null, volumeUsd: market.volume ?? null });
  if (spot) links.push({ kind: "spot", label: `${spot.symbol}/USDC`, url: hyperTradeUrl(spot), coin: spot.coin, ...live24h(spot) });
  if (perp) links.push({ kind: "perp", label: `${perp.coin}-USD`, url: hyperTradeUrl(perp), coin: perp.coin, ...live24h(perp) });
  return links;
}

/** Funding is paid hourly on Hyperliquid; APR is the hourly rate × 24 × 365, shown as a percentage. */
export function fundingText(hourly: number): { hourly: string; apr: string } {
  const pct = (value: number, digits: number) => `${value > 0 ? "+" : ""}${value.toFixed(digits)}%`;
  return { hourly: pct(hourly * 100, 4), apr: pct(hourly * 100 * 24 * 365, 1) };
}

/** A signed percentage for a value already in percent, e.g. a 24h change. */
export function signedPct(value: number, digits = 2): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(digits)}%`;
}

/** Market type shown beside the market name: deployer (HIP-3) perps are named "<dex>:<coin>". */
export function marketBadge(link: Pick<TradeLink, "kind" | "coin">): "Spot" | "Perp" | "HIP-3 perp" {
  return link.kind === "spot" ? "Spot" : link.coin.includes(":") ? "HIP-3 perp" : "Perp";
}

export function priceUsd(value: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumSignificantDigits: value >= 1 ? 6 : 4 }).format(value);
}

export function compactUsd(value: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 }).format(value);
}
