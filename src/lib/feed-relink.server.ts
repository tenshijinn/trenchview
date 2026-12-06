import type { Series } from "./market";
import { coinGeckoId } from "./market-sources";
import { cgCoinExists, cgFetch, readDb, seriesTtl } from "./market-feed.server";
import { dailyOpens, priceMatch, type FeedRelink } from "./feed-relink";

type SearchCoin = { id: string; symbol: string; name: string; thumb?: string; large?: string };

/**
 * Null unless CoinGecko explicitly reports the listing as removed. A successor is offered only
 * when its price history matches the removed listing's stored history; never by ticker alone.
 */
export async function findRelink(id: string, symbolHint: string): Promise<FeedRelink | null> {
  if (id.startsWith("hl:") || coinGeckoId(id) !== id) return null;
  if ((await cgCoinExists(id)) !== false) return null;
  const db = await readDb();
  const [token, history] = await Promise.all([
    db.from("market_tokens").select("symbol").eq("id", id).maybeSingle(),
    db.from("market_series").select("points").eq("token_id", id),
  ]);
  const symbol = ((token.data as { symbol?: string } | null)?.symbol || symbolHint).trim();
  const none: FeedRelink = { id, symbol: symbol.toUpperCase(), replacement: null, matchedDays: 0 };
  const stored = dailyOpens(((history.data ?? []) as { points: [number, number][] | null }[]).flatMap(row => row.points ?? []));
  if (!symbol || !stored.size) return none;
  const found = await cgFetch<{ coins: SearchCoin[] }>("/search?query=" + encodeURIComponent(symbol), 5 * 60 * 1000).catch(() => null);
  const candidates = (found?.coins ?? []).filter(coin => coin.id !== id && coin.symbol.toLowerCase() === symbol.toLowerCase()).slice(0, 3);
  for (const coin of candidates) {
    const series = await cgFetch<Series>(
      `/coins/${encodeURIComponent(coin.id)}/market_chart?vs_currency=usd&days=365`, seriesTtl("365"),
    ).catch(() => null);
    const match = priceMatch(stored, dailyOpens(series?.prices ?? []));
    if (match.ok) {
      return {
        ...none,
        matchedDays: match.days,
        replacement: { id: coin.id, symbol: coin.symbol.toUpperCase(), name: coin.name, image: coin.large || coin.thumb || "", chg: null, remote: true, source: "coingecko" },
      };
    }
  }
  return none;
}
