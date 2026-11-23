import type { Series } from "./market";

type CmcFetch = <T>(path: string) => Promise<T>;
type Quote = { timestamp: string; quote?: { USD?: { price?: number; volume_24h?: number } } };

/** Never let CMC's default asset become another token's cached history. */
export async function fetchExactCmcHistory(
  id: string,
  days: string,
  request: CmcFetch,
  symbol?: string,
): Promise<Series> {
  // CMC's map endpoint filters by symbol, not slug; verify the slug ourselves.
  const mapped = await request<{ data?: { id: number; slug: string }[] }>(
    symbol
      ? `/v1/cryptocurrency/map?symbol=${encodeURIComponent(symbol.toUpperCase())}`
      : `/v1/cryptocurrency/map?slug=${encodeURIComponent(id)}&limit=1`,
  );
  const coin = mapped.data?.find(candidate => candidate.slug === id);
  if (!coin || !Number.isSafeInteger(coin.id) || coin.id <= 0) {
    throw new Error("No exact backup price feed is available for this asset.");
  }
  const dayCount = Math.min(365, days === "max" ? 365 : Math.max(1, Number(days)));
  const end = new Date();
  const start = new Date(end.getTime() - dayCount * 86_400_000);
  const interval = dayCount <= 1 ? "5m" : dayCount <= 90 ? "1h" : "daily";
  const history = await request<{ data?: { id: number; slug?: string; quotes?: Quote[] } }>(
    `/v2/cryptocurrency/quotes/historical?id=${coin.id}&convert=USD&time_start=${encodeURIComponent(start.toISOString())}&time_end=${encodeURIComponent(end.toISOString())}&interval=${interval}`,
  );
  if (history.data?.id !== coin.id || (history.data.slug !== undefined && history.data.slug !== id)) {
    throw new Error("Backup price history does not match the requested asset.");
  }
  const quotes = history.data.quotes ?? [];
  return {
    prices: quotes.flatMap(point => {
      const price = point.quote?.USD?.price;
      const time = Date.parse(point.timestamp);
      return typeof price === "number" && Number.isFinite(price) && price > 0 && Number.isFinite(time)
        ? [[time, price] as [number, number]] : [];
    }),
    volumes: quotes.flatMap(point => {
      const volume = point.quote?.USD?.volume_24h;
      const time = Date.parse(point.timestamp);
      return typeof volume === "number" && Number.isFinite(volume) && Number.isFinite(time)
        ? [[time, volume] as [number, number]] : [];
    }),
  };
}