export type MarketSource = "binance" | "hyperliquid" | "coingecko";
export const MARKET_SOURCES: MarketSource[] = ["binance", "hyperliquid", "coingecko"];
export const SOURCE_NAMES: Record<MarketSource, string> = {
  binance: "Binance", hyperliquid: "Hyperliquid", coingecko: "CoinGecko",
};
/** New source-qualified keys bypass old empty/misidentified caches and retain provenance. */
export function historyKeys(days: string): string[] {
  return MARKET_SOURCES.map(source => `feed-v2:${source}:${days}`);
}
export function sourceFromKey(key: string): MarketSource | null {
  return MARKET_SOURCES.find(source => key.startsWith(`feed-v2:${source}:`)) ?? null;
}
/** Explicit, verified legacy provider aliases; never infer identities from a ticker alone. */
export function coinGeckoId(id: string): string {
  return ({ "momentum-token": "momentum-3", "lista-dao": "lista", "stonk-fun": "stonk-3" } as Record<string, string>)[id] ?? id;
}