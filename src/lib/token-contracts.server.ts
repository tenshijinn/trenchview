// Looks up the exact listing behind each alert token so fired signals can name
// chains and contract addresses. Uses the same cached listing request as the
// swap card; a failed lookup yields no addresses rather than a guess.
import { z } from "zod";
import { cgFetch } from "./market-feed.server";
import { tokenChains, type TokenAsset } from "./token-contracts";

const listing = z.object({
  id: z.string(),
  platforms: z.record(z.string(), z.string().nullable()).optional(),
  detail_platforms: z
    .record(z.string(), z.object({ decimal_place: z.number().nullable().optional(), contract_address: z.string().nullable().optional() }).nullable())
    .optional(),
});

const LOOKUP_MS = 4000;

export type ResolvedAssets = { a: TokenAsset; b: TokenAsset; resolved: boolean };

async function chainsFor(id: string): Promise<{ chains: TokenAsset["chains"]; ok: boolean }> {
  if (id.startsWith("hl:")) return { chains: [], ok: true };
  try {
    const raw = await Promise.race([
      cgFetch<unknown>(`/coins/${encodeURIComponent(id)}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false`, 24 * 60 * 60 * 1000),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("listing lookup timed out")), LOOKUP_MS)),
    ]);
    return { chains: tokenChains(listing.parse(raw), id), ok: true };
  } catch (e) {
    console.error("token contract lookup failed", id, e instanceof Error ? e.message : e);
    return { chains: [], ok: false };
  }
}

/** Chains and addresses for an alert's two tokens, by exact ID. Never throws. */
export async function resolveAssets(alert: { token_a: string; token_b: string; symbol_a: string; symbol_b: string }): Promise<ResolvedAssets> {
  const [a, b] = await Promise.all([chainsFor(alert.token_a), chainsFor(alert.token_b)]);
  return {
    a: { id: alert.token_a, symbol: alert.symbol_a.toUpperCase(), chains: a.chains },
    b: { id: alert.token_b, symbol: alert.symbol_b.toUpperCase(), chains: b.chains },
    resolved: a.ok && b.ok,
  };
}
