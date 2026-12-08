// Chooses a listing from a provider search for a token that is not in the
// main list. Only exact id, ticker or name matches count: a partial match
// could be an unrelated asset.
export type Listing = { id: string; symbol: string; name: string; market_cap_rank?: number | null };

const rank = (l: Listing) => l.market_cap_rank ?? Number.POSITIVE_INFINITY;

export function pickListing(query: string, coins: Listing[]): { match: Listing | null; others: Listing[] } {
  const q = query.trim().toLowerCase();
  if (!q) return { match: null, others: [] };
  const byId = coins.find((c) => c.id.toLowerCase() === q);
  if (byId) return { match: byId, others: [] };
  let exact = coins.filter((c) => c.symbol.toLowerCase() === q);
  if (!exact.length) exact = coins.filter((c) => c.name.toLowerCase() === q);
  if (!exact.length) return { match: null, others: coins.slice(0, 5) };
  // Largest listing first; the sort is stable, so unranked ones keep the provider's order.
  const sorted = [...exact].sort((x, y) => rank(x) - rank(y));
  return { match: sorted[0] ?? null, others: sorted.slice(1, 5) };
}

export const describeListing = (l: Listing) => `${l.name} (${l.symbol.toUpperCase()}, id ${l.id})`;
