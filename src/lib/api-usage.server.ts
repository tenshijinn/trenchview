// Daily request counters per outside data provider and per AI tool, read by the business reports.

type Bump = { requests?: number; errors?: number; rateLimited?: number };

/** Adds to today's counters. Never throws: counting must not break the request it describes. */
export async function countApi(provider: string, item: string, bump: Bump = { requests: 1 }): Promise<void> {
  if (process.env["VITEST"]) return;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.rpc("bump_api_usage", {
      _provider: provider,
      _item: item,
      _requests: bump.requests ?? 0,
      _errors: bump.errors ?? 0,
      _rate_limited: bump.rateLimited ?? 0,
    });
  } catch { /* Best effort. */ }
}

/** `/coins/bitcoin/market_chart?days=30` becomes `coins/:id/market_chart`, so counters group by endpoint. */
export function endpointOf(path: string): string {
  const fixed = new Set(["coins", "markets", "list", "search", "simple", "price", "market_chart", "range", "ohlc", "onchain", "networks", "pools", "trending_pools", "ohlcv", "info", "tokens", "wallets", "balances", "news", "global", "categories", "contract", "multi", "dexes"]);
  const parts = (path.split("?")[0] ?? "").split("/").filter(Boolean).map((part) => (fixed.has(part) ? part : ":id"));
  return parts.join("/").slice(0, 80) || "/";
}

/**
 * Runs a provider request and counts it. The count is written while the provider is
 * answering, so a successful request waits for nothing extra.
 * `expected` lists statuses that are normal answers (e.g. "not listed"), not failures.
 */
export async function counted(provider: string, item: string, run: () => Promise<Response>, expected: number[] = []): Promise<Response> {
  const bump = countApi(provider, item);
  let res: Response;
  try {
    res = await run();
  } catch (error) {
    await bump;
    await countApi(provider, item, { errors: 1 });
    throw error;
  }
  await bump;
  if (!res.ok && !expected.includes(res.status)) {
    await countApi(provider, item, { errors: 1, rateLimited: res.status === 429 ? 1 : 0 });
  }
  return res;
}
