import type { Series } from "./market";
import { fetchHyperliquidHistory } from "./hyperliquid.server";
import { coinGeckoId, historyKeys, sourceFromKey, type MarketSource } from "./market-sources";
import { selectMarketHistory } from "./select-market-history.server";
import { fetchBinanceHistory } from "./binance-history.server";
import { counted, endpointOf } from "./api-usage.server";

const CG_FREE = "https://api.coingecko.com/api/v3";
const CG_PRO = "https://pro-api.coingecko.com/api/v3";
/** Paid CoinGecko key (COINGECKO_PRO_API_KEY) uses the Pro host with no throttle gap. */
function cgConfig(deep = false) {
  // Extended-history key (COINGECKO_DEEP_API_KEY) is used only for full-history requests.
  const extended = deep ? process.env["COINGECKO_DEEP_API_KEY"] : undefined;
  if (extended) return { base: CG_PRO, header: "x-cg-pro-api-key", key: extended, gap: 50 };
  const pro = process.env["COINGECKO_PRO_API_KEY"];
  if (pro) return { base: CG_PRO, header: "x-cg-pro-api-key", key: pro, gap: 50 };
  const demo = process.env["COINGECKO_API_KEY"];
  return { base: CG_FREE, header: "x-cg-demo-api-key", key: demo, gap: 600 };
}


const cache = new Map<string, { ts: number; data: unknown }>();
const inflight = new Map<string, Promise<unknown>>();

// CoinGecko's free tier rate-limits hard, so serialise requests with a gap.
let chain: Promise<unknown> = Promise.resolve();
let lastCall = 0;
let rateLimitedUntil = 0;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function queue<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(async () => {
    const wait = cgConfig().gap - (Date.now() - lastCall);
    if (wait > 0) await sleep(wait);
    try {
      return await fn();
    } finally {
      lastCall = Date.now();
    }
  });
  chain = run.catch(() => undefined);
  return run as Promise<T>;
}

export async function cgFetch<T>(path: string, ttlMs: number, opts: { deep?: boolean } = {}): Promise<T> {
  if (opts.deep) return cgFetchDeep<T>(path, ttlMs);
  const hit = cache.get(path);
  if (hit && Date.now() - hit.ts < ttlMs) return hit.data as T;

  const pending = inflight.get(path);
  if (pending) return pending as Promise<T>;

  const cg = cgConfig();
  const headers: Record<string, string> = {
    accept: "application/json",
    // CoinGecko rejects requests without a User-Agent with a 403.
    "user-agent": "Mozilla/5.0 (compatible; TrenchView/1.0)",
  };
  if (cg.key) headers[cg.header] = cg.key;

  const task = queue(async () => {
    let lastErr = "";
    for (let i = 0; i < 3; i++) {
      // Re-check: a concurrent request may have filled the cache while queued.
      const fresh = cache.get(path);
      if (fresh && Date.now() - fresh.ts < ttlMs) return fresh.data as T;
      const cooldown = rateLimitedUntil - Date.now();
      if (cooldown > 0) await sleep(cooldown);
      let res: Response;
      try {
        res = await counted("coingecko", endpointOf(path), () => fetch(cg.base + path, { headers }), [404]);
      } catch {
        lastErr = "network";
        break;
      }
      if (res.ok) {
        const data = (await res.json()) as T;
        cache.set(path, { ts: Date.now(), data });
        return data;
      }
      lastErr = String(res.status);
      if (res.status !== 429) break;
      const retryAfter = Number(res.headers.get("retry-after"));
      const wait = Number.isFinite(retryAfter) && retryAfter > 0
        ? retryAfter * 1000
        : 4000 * Math.pow(2, i);
      rateLimitedUntil = Date.now() + wait;
    }
    // Serve stale data rather than failing the page.
    if (hit) return hit.data as T;
    throw new Error(
      lastErr === "429"
        ? "Price data is rate limited right now — please retry in a moment."
        : "CoinGecko error " + lastErr,
    );
  }).finally(() => inflight.delete(path));

  inflight.set(path, task);
  return task;
}

/** Full-history request with the extended-history key; one attempt, so a plan limit fails fast and callers fall back. */
async function cgFetchDeep<T>(path: string, ttlMs: number): Promise<T> {
  const cacheKey = "deep:" + path;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.ts < ttlMs) return hit.data as T;
  const cg = cgConfig(true);
  const headers: Record<string, string> = { accept: "application/json", "user-agent": "Mozilla/5.0 (compatible; TrenchView/1.0)" };
  if (cg.key) headers[cg.header] = cg.key;
  const res = await queue(() => counted("coingecko-analyst", endpointOf(path), () => fetch(cg.base + path, { headers }), [404]));
  if (!res.ok) throw new Error("CoinGecko error " + res.status);
  const data = (await res.json()) as T;
  cache.set(cacheKey, { ts: Date.now(), data });
  return data;
}

/** False only when CoinGecko explicitly reports the listing as removed; null when unknown. */
export async function cgCoinExists(id: string): Promise<boolean | null> {
  try {
    await cgFetch<unknown>(
      `/coins/${encodeURIComponent(id)}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false&sparkline=false`,
      30 * 60 * 1000,
    );
    return true;
  } catch (e) {
    return e instanceof Error && e.message === "CoinGecko error 404" ? false : null;
  }
}

/* ------------------------------------------------------------------ *
 * Backend cache. Market data is stored in our own database so the app
 * reads from us instead of hitting CoinGecko on every page load.
 * ------------------------------------------------------------------ */

export type DbClient = import("@supabase/supabase-js").SupabaseClient;

export async function readDb(): Promise<DbClient> {
  const { createClient } = await import("@supabase/supabase-js");
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input: RequestInfo | URL, init?: RequestInit) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  }) as DbClient;
}

export async function writeDb(): Promise<DbClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as DbClient;
}

/* ---------------- price history ---------------- */

export const seriesTtl = (days: string) =>
  days === "1" ? 2 * 60 * 1000 : days === "7" || days === "30" ? 10 * 60 * 1000 : 30 * 60 * 1000;

/** Exact-asset reference: do not substitute a same-symbol derivative. */
async function referencePrice(id: string): Promise<number | null> {
  try {
    const canonical = coinGeckoId(id);
    const r = await cgFetch<Record<string, { usd?: number }>>(
      `/simple/price?ids=${encodeURIComponent(canonical)}&vs_currencies=usd`, 5 * 60 * 1000,
    );
    return r[canonical]?.usd ?? null;
  } catch { return null; }
}

/** One history window straight from the providers in priority order, without storing it. */
export async function fetchLiveSeries(
  db: DbClient,
  id: string,
  days: string,
): Promise<{ series: Series; source: MarketSource } | null> {
  const { data: tok } = await db.from("market_tokens").select("symbol").eq("id", id).maybeSingle();
  const symbol = (tok as { symbol?: string } | null)?.symbol;
  const native = id.startsWith("hl:");
  const reference = native ? null : await referencePrice(id);
  // Full history ("max") exists only on the asset's own feed: exchange fallbacks cap at about 1,000 bars.
  const full = days === "max";
  return selectMarketHistory(native, {
    binance: () => symbol && !full ? fetchBinanceHistory(symbol, days, reference) : Promise.resolve(null),
    hyperliquid: () => full && !native ? Promise.resolve(null) : fetchHyperliquidHistory(id, symbol, full ? "5000" : days, reference),
    coingecko: () => cgFetch<Series>(
      `/coins/${encodeURIComponent(coinGeckoId(id))}/market_chart?vs_currency=usd&days=${days}`, seriesTtl(days), { deep: full },
    ),
  });
}

const seriesRefresh = new Map<string, Promise<void>>();

async function refreshSeries(id: string, days: string): Promise<void> {
  const key = `${id}:${days}`;
  const running = seriesRefresh.get(key);
  if (running) return running;
  const task = (async () => {
    const db = await writeDb();
    const selected = await fetchLiveSeries(db, id, days);
    if (!selected) return; // Never cache empty responses as fresh history.
    const { series: raw, source } = selected;
    const saved = await db.from("market_series").upsert(
      {
        token_id: id,
        days: `feed-v2:${source}:${days}`,
        points: raw.prices ?? [],
        volumes: raw.total_volumes ?? raw.volumes ?? [],
        updated_at: new Date().toISOString(),
      },
      { onConflict: "token_id,days" },
    );
    if (saved.error) throw new Error(saved.error.message);
  })()
    .catch((e) => console.error("series refresh failed", e))
    .finally(() => seriesRefresh.delete(key));
  seriesRefresh.set(key, task);
  return task;
}

export async function loadSeries(
  db: DbClient,
  id: string,
  days: string,
  opts: { refresh?: boolean } = {},
): Promise<{ prices: [number, number][]; volumes: [number, number][]; source: MarketSource | null } | null> {
  const read = async () => {
    const { data } = await db
      .from("market_series")
      .select("points,volumes,updated_at,days")
      .eq("token_id", id)
      .in("days", historyKeys(days))
      .order("updated_at", { ascending: false }).limit(1).maybeSingle();
    return data as { points: [number, number][]; volumes: [number, number][]; updated_at: string; days: string } | null;
  };

  let row = await read();
  // Cache-only read: used by jobs once their refresh budget is spent.
  if (opts.refresh === false) {
    return row ? { prices: row.points ?? [], volumes: row.volumes ?? [], source: sourceFromKey(row.days) } : null;
  }
  if (!row || !row.points?.length) {
    await refreshSeries(id, days);
    row = await read();
    if (!row) return null;
  } else if (Date.now() - Date.parse(row.updated_at) > seriesTtl(days)) {
    // Workers cancel un-awaited work after responding, so refresh inline
    // (bounded) and fall back to the stored copy if the provider is slow.
    await Promise.race([refreshSeries(id, days), new Promise((r) => setTimeout(r, 8000))]);
    row = (await read()) ?? row;
  }
  return { prices: row.points ?? [], volumes: row.volumes ?? [], source: sourceFromKey(row.days) };
}

/** Full history when the provider plan allows it, otherwise the longest standard window. */
export async function loadRangeSeries(db: DbClient, id: string, days: string) {
  const series = await loadSeries(db, id, days);
  return series?.prices.length || days !== "max" ? series : loadSeries(db, id, "730");
}
