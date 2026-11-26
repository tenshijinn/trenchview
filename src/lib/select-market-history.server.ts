import type { Series } from "./market";
import type { MarketSource } from "./market-sources";
type Feeds = Record<MarketSource, () => Promise<Series | null>>;
export async function selectMarketHistory(nativeHyperliquid: boolean, feeds: Feeds): Promise<{ series: Series; source: MarketSource } | null> {
  const order: MarketSource[] = nativeHyperliquid ? ["hyperliquid"] : ["binance", "hyperliquid", "coingecko"];
  for (const source of order) {
    try {
      const series = await feeds[source]();
      if (series?.prices.some(point => Number.isFinite(point[0]) && Number.isFinite(point[1]) && point[1] > 0)) {
        return { series, source };
      }
    } catch { /* Try the next independent feed. */ }
  }
  return null;
}