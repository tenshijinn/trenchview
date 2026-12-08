import { ToolError } from "@lovable.dev/mcp-js";
import type { supabaseAnon } from "./supabase";
import { describeListing, pickListing, type Listing } from "./token-lookup";

export type ResolvedToken = {
  id: string;
  symbol: string;
  name: string;
  /** Set when the token came from a provider search rather than the main list. */
  note?: string;
};

/** Finds a token in the main list by id, ticker or name. */
export async function resolveToken(
  supabase: ReturnType<typeof supabaseAnon>,
  query: string,
): Promise<ResolvedToken | null> {
  const q = query.trim();
  const { data } = await supabase
    .from("market_tokens")
    .select("id,symbol,name,market_cap")
    .or(`id.eq.${q.toLowerCase()},symbol.ilike.${q},name.ilike.${q}`)
    .order("market_cap", { ascending: false, nullsFirst: false })
    .limit(1);
  return ((data ?? [])[0] as ResolvedToken | undefined) ?? null;
}

const SEARCH_TTL_MS = 5 * 60 * 1000;
const ID_SHAPE = /^[a-z0-9][a-z0-9_.-]{1,99}$/;

async function searchListings(query: string): Promise<Listing[]> {
  // Server-only module, loaded on demand so the tool list builds without it.
  const feed = await import("@/lib/market-feed.server");
  const found = await feed
    .cgFetch<{ coins?: Listing[] }>("/search?query=" + encodeURIComponent(query), SEARCH_TTL_MS)
    .catch(() => null);
  return (found?.coins ?? []).slice(0, 50);
}

async function listingById(id: string): Promise<Listing | null> {
  if (!ID_SHAPE.test(id)) return null;
  const feed = await import("@/lib/market-feed.server");
  const coin = await feed
    .cgFetch<Listing>(
      `/coins/${encodeURIComponent(id)}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false&sparkline=false`,
      SEARCH_TTL_MS,
    )
    .catch(() => null);
  return coin?.id === id && coin.symbol ? coin : null;
}

/**
 * Finds a token for an agent tool: the main list first, then an exact id,
 * ticker or name match on CoinGecko. Read-only; nothing is stored.
 */
export async function findToken(
  supabase: ReturnType<typeof supabaseAnon>,
  query: string,
): Promise<ResolvedToken> {
  const listed = await resolveToken(supabase, query);
  if (listed) return listed;

  const q = query.trim();
  const { match, others } = pickListing(q, await searchListings(q));
  const found = match ?? (await listingById(q.toLowerCase()));
  if (!found) {
    const hint = others.length
      ? ` Closest listings: ${others.map(describeListing).join("; ")}. Pass one of these ids to use it.`
      : "";
    throw new ToolError(`Unknown token: ${query}.${hint}`);
  }
  const same = others.length
    ? ` Other listings with the same ticker: ${others.map(describeListing).join("; ")}; pass an id to use one of them.`
    : "";
  return {
    id: found.id,
    symbol: found.symbol.toUpperCase(),
    name: found.name,
    note: `"${q}" is outside TrenchView's main list, so the CoinGecko listing ${describeListing(found)} was used.${same}`,
  };
}

/** Text appended to a tool result when a token came from outside the main list. */
export function listingNotes(...tokens: ResolvedToken[]): string {
  const notes = tokens.map((t) => t.note).filter((n): n is string => Boolean(n));
  return notes.length ? `\nNote: ${notes.join(" ")}` : "";
}

/** Accounts that always have full access (owner testing accounts). */
const OWNER_EMAILS = ["wayneanthony.d@gmail.com"];

export function isOwnerEmail(email: string | null | undefined): boolean {
  return Boolean(email && OWNER_EMAILS.includes(email.trim().toLowerCase()));
}
