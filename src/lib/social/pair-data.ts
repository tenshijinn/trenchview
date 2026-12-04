import type { supabaseAnon } from "../mcp/supabase";
import type { Candle } from "../indicators";
import { buildRatio } from "../market";
import { historyKeys } from "../market-sources";

type Db = ReturnType<typeof supabaseAnon>;
type SeriesRow = { points: [number, number][] | null; volumes: [number, number][] | null };

const DAILY_KEYS = historyKeys("365");
const DAY_SEC = 86_400;

/** Well-known assets, by exact CoinGecko ID, that posts may feature when their cached history is fresh. */
export const FEATURED_IDS = [
  "bitcoin", "ethereum", "solana", "jupiter-exchange-solana", "hyperliquid", "pepe", "dogwifcoin", "bonk",
  "popcat", "raydium", "zcash", "starknet", "near", "algorand", "dogecoin", "ripple", "chainlink", "sui", "binancecoin",
];

/** Featured assets whose daily history was refreshed within the last two days, in list order. */
export async function freshFeaturedIds(db: Db, now: Date): Promise<string[]> {
  const since = new Date(now.getTime() - 2 * DAY_SEC * 1000).toISOString();
  const { data } = await db
    .from("market_series")
    .select("token_id")
    .in("token_id", FEATURED_IDS)
    .in("days", DAILY_KEYS)
    .gt("updated_at", since);
  const fresh = new Set(((data ?? []) as { token_id: string }[]).map((r) => r.token_id));
  return FEATURED_IDS.filter((id) => fresh.has(id));
}

/** Rotates through every ordered pair of the given ids, one per day. */
export function pickPair(ids: string[], day: number, variation: number): [string, string] | null {
  const pairs: [string, string][] = [];
  for (const a of ids) for (const b of ids) if (a !== b) pairs.push([a, b]);
  if (!pairs.length) return null;
  // A stride coprime with most list sizes keeps consecutive days on different coins.
  const index = (((day * 7 + variation * 11) % pairs.length) + pairs.length) % pairs.length;
  return pairs[index] ?? null;
}

async function loadSeries(db: Db, id: string) {
  const { data } = await db
    .from("market_series")
    .select("points,volumes")
    .eq("token_id", id)
    .in("days", DAILY_KEYS)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const row = data as SeriesRow | null;
  return row ? { prices: row.points ?? [], volumes: row.volumes ?? [] } : null;
}

export type PairData = { symbolA: string; symbolB: string; candles: Candle[] };

/** Daily ratio candles and tickers for an exact pair of ids, from cached history only. */
export async function loadPair(db: Db, a: string, b: string): Promise<PairData | null> {
  const [sa, sb, tokens] = await Promise.all([
    loadSeries(db, a),
    loadSeries(db, b),
    db.from("market_tokens").select("id,symbol").in("id", [a, b]),
  ]);
  if (!sa || !sb) return null;
  const rows = (tokens.data ?? []) as { id: string; symbol: string }[];
  const symbolA = rows.find((r) => r.id === a)?.symbol;
  const symbolB = rows.find((r) => r.id === b)?.symbol;
  if (!symbolA || !symbolB) return null;
  return { symbolA, symbolB, candles: buildRatio(sa, sb, DAY_SEC) };
}
