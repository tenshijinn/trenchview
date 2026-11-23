import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { buildRatio, TIMEFRAMES, type Series, type Token } from "./market";
import type { Candle } from "./indicators";
import { fetchExactCmcHistory } from "./cmc-history.server";
import { fetchBinanceHistory } from "./binance-history.server";

const CG_FREE = "https://api.coingecko.com/api/v3";
const CG_PRO = "https://pro-api.coingecko.com/api/v3";
/** Paid CoinGecko key (COINGECKO_PRO_API_KEY) uses the Pro host with no throttle gap. */
function cgConfig() {
  const pro = process.env["COINGECKO_PRO_API_KEY"];
  if (pro) return { base: CG_PRO, header: "x-cg-pro-api-key", key: pro, gap: 50 };
  const demo = process.env["COINGECKO_API_KEY"];
  return { base: CG_FREE, header: "x-cg-demo-api-key", key: demo, gap: 600 };
}
const CMC = "https://pro-api.coinmarketcap.com";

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

async function cgFetch<T>(path: string, ttlMs: number): Promise<T> {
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
        res = await fetch(cg.base + path, { headers });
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

async function cmcFetch<T>(path: string): Promise<T> {
  const apiKey = process.env["COINMARKETCAP_API_KEY"];
  if (!apiKey) throw new Error("CoinMarketCap fallback is not configured.");
  const res = await fetch(CMC + path, {
    headers: {
      accept: "application/json",
      "x-cmc_pro_api_key": apiKey,
    },
  });
  if (!res.ok) {
    const detail = await res.text();
    console.error(`CoinMarketCap error [${res.status}]: ${detail}`);
    throw new Error(`CoinMarketCap error ${res.status}`);
  }
  return (await res.json()) as T;
}


/* ------------------------------------------------------------------ *
 * Backend cache. Market data is stored in our own database so the app
 * reads from us instead of hitting CoinGecko on every page load.
 * ------------------------------------------------------------------ */

type DbClient = import("@supabase/supabase-js").SupabaseClient;

async function readDb(): Promise<DbClient> {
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

async function writeDb(): Promise<DbClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as DbClient;
}

type MarketRow = {
  id: string;
  symbol: string;
  name: string;
  image: string;
  price_change_percentage_24h: number | null;
  total_volume: number | null;
  market_cap: number | null;
};

type CmcListing = {
  id: number;
  name: string;
  symbol: string;
  slug: string;
  quote?: {
    USD?: {
      percent_change_24h?: number | null;
      volume_24h?: number | null;
      market_cap?: number | null;
    };
  };
};

const marketKey = (row: MarketRow) =>
  `${row.symbol.trim().toUpperCase()}|${row.name.trim().toLowerCase()}`;

function dedupeMarketRows(rows: MarketRow[]): MarketRow[] {
  const byId = new Map<string, MarketRow>();
  const byIdentity = new Map<string, string>();
  for (const row of rows) {
    const identity = marketKey(row);
    const existingId = byIdentity.get(identity);
    const existing = existingId ? byId.get(existingId) : byId.get(row.id);
    if (existing) {
      if ((row.market_cap ?? 0) > (existing.market_cap ?? 0)) {
        byId.delete(existing.id);
        byId.set(row.id, row);
        byIdentity.set(identity, row.id);
      }
      continue;
    }
    byId.set(row.id, row);
    byIdentity.set(identity, row.id);
  }
  return [...byId.values()];
}

async function cmcMarketRows(): Promise<MarketRow[]> {
  const result = await cmcFetch<{ data?: CmcListing[] }>(
    "/v1/cryptocurrency/listings/latest?start=1&limit=500&convert=USD",
  );
  return dedupeMarketRows(
    (result.data ?? []).map((coin) => {
      const usd = coin.quote?.USD;
      return {
        id: coin.slug,
        symbol: coin.symbol,
        name: coin.name,
        image: `https://s2.coinmarketcap.com/static/img/coins/64x64/${coin.id}.png`,
        price_change_percentage_24h: usd?.percent_change_24h ?? null,
        total_volume: usd?.volume_24h ?? null,
        market_cap: usd?.market_cap ?? null,
      };
    }),
  );
}

type TokenRow = {
  id: string;
  symbol: string;
  name: string;
  image: string;
  chg_24h: number | null;
  total_volume: number | null;
  market_cap: number | null;
  rank: number | null;
};

export type MarketTokens = {
  gainers: Token[];
  rest: Token[];
  member: boolean;
  freeLimit: number;
};

/** Free accounts can chart the top 3 gainers; everything else needs a membership. */
export const FREE_TOKEN_LIMIT = 3;

const rowToToken = (r: TokenRow): Token => ({
  id: r.id,
  symbol: (r.symbol || "").toUpperCase(),
  name: r.name,
  image: r.image,
  chg: r.chg_24h,
  volume: r.total_volume,
  mcap: r.market_cap,
  rank: r.rank,
});

const TOKENS_TTL = 5 * 60 * 1000;
// Ignore illiquid micro-caps so the gainers board isn't noise.
const MIN_VOLUME = 500_000;
const MIN_MCAP = 5_000_000;

let tokensRefresh: Promise<void> | null = null;

async function refreshTokens(): Promise<void> {
  if (tokensRefresh) return tokensRefresh;
  tokensRefresh = (async () => {
    const base =
      "/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&sparkline=false&price_change_percentage=24h&page=";
    let rows: MarketRow[] = [];
    for (const page of ["1", "2"]) {
      try {
        rows.push(...(await cgFetch<MarketRow[]>(base + page, TOKENS_TTL)));
      } catch {
        break;
      }
    }
    rows = dedupeMarketRows(rows);
    if (!rows.length) rows = await cmcMarketRows();
    if (!rows.length) return;

    const db = await writeDb();
    const { data: stored } = await db.from("market_tokens").select("id,symbol,name,image");
    const storedByIdentity = new Map(
      ((stored ?? []) as { id: string; symbol: string; name: string; image: string }[]).map((row) => [
        `${row.symbol.trim().toUpperCase()}|${row.name.trim().toLowerCase()}`,
        row,
      ]),
    );
    rows = dedupeMarketRows(
      rows.map((row) => {
        const known = storedByIdentity.get(marketKey(row));
        return known ? { ...row, id: known.id, image: known.image || row.image } : row;
      }),
    );

    const eligible = rows
      .filter(
        (r) =>
          typeof r.price_change_percentage_24h === "number" &&
          (r.total_volume ?? 0) >= MIN_VOLUME &&
          (r.market_cap ?? 0) >= MIN_MCAP,
      )
      .sort(
        (a, b) => (b.price_change_percentage_24h ?? 0) - (a.price_change_percentage_24h ?? 0),
      );
    const ranks = new Map(eligible.map((r, i) => [r.id, i + 1]));

    const now = new Date().toISOString();
    await db.from("market_tokens").upsert(
      rows.map((r) => ({
        id: r.id,
        symbol: (r.symbol || "").toUpperCase(),
        name: r.name,
        image: r.image ?? "",
        chg_24h: r.price_change_percentage_24h,
        total_volume: r.total_volume,
        market_cap: r.market_cap,
        rank: ranks.get(r.id) ?? null,
        updated_at: now,
      })),
      { onConflict: "id" },
    );
    // Rows missing from this fetch keep old ranks otherwise and stay "trending" forever.
    await db.from("market_tokens").update({ rank: null }).lt("updated_at", now).not("rank", "is", null);
  })()
    .catch((e) => console.error("token refresh failed", e))
    .finally(() => {
      tokensRefresh = null;
    });
  return tokensRefresh;
}

export const getMarketTokens = createServerFn({ method: "GET" }).handler(
  async (): Promise<MarketTokens> => {
    const db = await readDb();
    const read = async () => {
      const cols = "id,symbol,name,image,chg_24h,total_volume,market_cap,rank,updated_at";
      // Ranked gainers are read separately so low-cap runners aren't cut by the market-cap limit.
      const [ranked, top] = await Promise.all([
        db.from("market_tokens").select(cols).not("rank", "is", null).order("rank").limit(300),
        db.from("market_tokens").select(cols)
          .order("market_cap", { ascending: false, nullsFirst: false }).limit(600),
      ]);
      const seen = new Set<string>();
      return [...(ranked.data ?? []), ...(top.data ?? [])].filter((r) =>
        seen.has(r.id) ? false : (seen.add(r.id), true),
      ) as (TokenRow & { updated_at: string })[];
    };

    let rows = await read();
    const newest = rows.reduce((m, r) => Math.max(m, Date.parse(r.updated_at)), 0);
    const stale = !rows.length || Date.now() - newest > TOKENS_TTL;

    if (stale) {
      if (!rows.length) {
        // Nothing stored yet — the first visitor has to wait for one fill.
        await refreshTokens();
        rows = await read();
      } else {
        await Promise.race([refreshTokens(), new Promise((r) => setTimeout(r, 8000))]);
        rows = await read();
      }
    }

    const tokens = rows.map(rowToToken);
    const gainers = tokens
      .filter((t) => t.rank != null)
      .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
    const seen = new Set(gainers.map((t) => t.id));
    const rest = tokens.filter((t) => !seen.has(t.id));

    const { isMember, optionalUserId } = await import("./auth.server");
    const member = await isMember(await optionalUserId());
    if (member) return { gainers, rest, member, freeLimit: FREE_TOKEN_LIMIT };

    // Free plan: only the top gainers stay selectable; the rest are preview-only.
    return {
      member,
      freeLimit: FREE_TOKEN_LIMIT,
      gainers: gainers.map((t, i) => (i < FREE_TOKEN_LIMIT ? t : { ...t, locked: true })),
      rest: rest.map((t) => ({ ...t, locked: true })),
    };
  },
);

export type TrendingPair = {
  tokenA: Token;
  tokenB: Token;
  ratioChange24h: number | null;
};

export const getTopGainerPair = createServerFn({ method: "GET" }).handler(
  async (): Promise<TrendingPair | null> => {
    const { gainers } = await getMarketTokens().catch(() => ({ gainers: [] as Token[] }));
    const first = gainers[0];
    const second = gainers[1];
    // Backend or feeds unavailable: let the page render without the pair line.
    if (!first || !second) return null;
    const a = first.chg;
    const b = second.chg;
    const ratioChange24h =
      typeof a === "number" && typeof b === "number" && b > -100
        ? ((1 + a / 100) / (1 + b / 100) - 1) * 100
        : null;
    return { tokenA: first, tokenB: second, ratioChange24h };
  },
);

/* ---------------- price history ---------------- */

const seriesTtl = (days: string) =>
  days === "1" ? 2 * 60 * 1000 : days === "7" || days === "30" ? 10 * 60 * 1000 : 30 * 60 * 1000;

/** Exact-asset USD price used to confirm a Binance ticker is the same coin. */
async function referencePrice(id: string, symbol: string): Promise<number | null> {
  try {
    const r = await cgFetch<Record<string, { usd?: number }>>(
      `/simple/price?ids=${encodeURIComponent(id)}&vs_currencies=usd`,
      5 * 60 * 1000,
    );
    if (typeof r[id]?.usd === "number") return r[id]!.usd!;
  } catch { /* try CMC */ }
  try {
    const m = await cmcFetch<{ data?: { id: number; slug: string }[] }>(
      `/v1/cryptocurrency/map?symbol=${encodeURIComponent(symbol.toUpperCase())}`,
    );
    const coin = m.data?.find((c) => c.slug === id);
    if (!coin) return null;
    const q = await cmcFetch<{ data?: Record<string, { quote?: { USD?: { price?: number } } }> }>(
      `/v2/cryptocurrency/quotes/latest?id=${coin.id}&convert=USD`,
    );
    return q.data?.[String(coin.id)]?.quote?.USD?.price ?? null;
  } catch {
    return null;
  }
}

const seriesRefresh = new Map<string, Promise<void>>();

async function refreshSeries(id: string, days: string): Promise<void> {
  const key = `${id}:${days}`;
  const running = seriesRefresh.get(key);
  if (running) return running;
  const task = (async () => {
    const db = await writeDb();
    const { data: tok } = await db.from("market_tokens").select("symbol").eq("id", id).maybeSingle();
    const symbol = (tok as { symbol?: string } | null)?.symbol;
    // Order: Binance (deep fine-grained candles) → CoinGecko → CoinMarketCap.
    let raw: Series | null = null;
    if (symbol) {
      raw = await fetchBinanceHistory(symbol, days, await referencePrice(id, symbol)).catch(() => null);
    }
    if (!raw) {
      try {
        raw = await cgFetch<Series>(
          `/coins/${encodeURIComponent(id)}/market_chart?vs_currency=usd&days=${days}`,
          seriesTtl(days),
        );
      } catch {
        raw = await fetchExactCmcHistory(id, days, cmcFetch, symbol);
      }
    }
    await db.from("market_series").upsert(
      {
        token_id: id,
        days,
        points: raw.prices ?? [],
        volumes: raw.total_volumes ?? raw.volumes ?? [],
        updated_at: new Date().toISOString(),
      },
      { onConflict: "token_id,days" },
    );
  })()
    .catch((e) => console.error("series refresh failed", e))
    .finally(() => seriesRefresh.delete(key));
  seriesRefresh.set(key, task);
  return task;
}

async function loadSeries(
  db: DbClient,
  id: string,
  days: string,
): Promise<{ prices: [number, number][]; volumes: [number, number][] } | null> {
  const read = async () => {
    const { data } = await db
      .from("market_series")
      .select("points,volumes,updated_at")
      .eq("token_id", id)
      .eq("days", days)
      .maybeSingle();
    return data as { points: [number, number][]; volumes: [number, number][]; updated_at: string } | null;
  };

  let row = await read();
  if (!row) {
    await refreshSeries(id, days);
    row = await read();
    if (!row) return null;
  } else if (Date.now() - Date.parse(row.updated_at) > seriesTtl(days)) {
    // Workers cancel un-awaited work after responding, so refresh inline
    // (bounded) and fall back to the stored copy if the provider is slow.
    await Promise.race([refreshSeries(id, days), new Promise((r) => setTimeout(r, 8000))]);
    row = (await read()) ?? row;
  }
  return { prices: row.points ?? [], volumes: row.volumes ?? [] };
}

export const getRatioCandles = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z.object({ a: z.string().min(1), b: z.string().min(1), tf: z.string().min(1) }).parse(d),
  )
  .handler(async ({ data }): Promise<Candle[]> => {
    const tf = TIMEFRAMES.find((t) => t.k === data.tf) ?? TIMEFRAMES[2]!;
    const days = String(tf.days);
    const db = await readDb();

    // Free plan: charting is limited to the top gainers.
    const { isMember, optionalUserId } = await import("./auth.server");
    if (!(await isMember(await optionalUserId()))) {
      const { data: free } = await db
        .from("market_tokens")
        .select("id")
        .not("rank", "is", null)
        .lte("rank", FREE_TOKEN_LIMIT);
      const allowed = new Set(((free ?? []) as { id: string }[]).map((r) => r.id));
      if (!allowed.has(data.a) || !allowed.has(data.b)) return [];
    }

    const [a, b] = await Promise.all([
      loadSeries(db, data.a, days),
      loadSeries(db, data.b, days),
    ]);
    if (!a || !b) return [];
    return buildRatio(a, b, tf.bucket);
  });

export const searchTokens = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ q: z.string().min(2).max(64) }).parse(d))
  .handler(async ({ data }): Promise<Token[]> => {
    // Search is a membership feature.
    const { isMember, optionalUserId } = await import("./auth.server");
    if (!(await isMember(await optionalUserId()))) return [];
    try {
      const r = await cgFetch<{
        coins: { id: string; symbol: string; name: string; thumb: string; large: string }[];
      }>("/search?query=" + encodeURIComponent(data.q), 5 * 60 * 1000);
      return (r.coins || []).slice(0, 25).map((c) => ({
        id: c.id,
        symbol: (c.symbol || "").toUpperCase(),
        name: c.name,
        image: c.large || c.thumb,
        chg: null,
        remote: true,
      }));
    } catch {
      const q = data.q.trim();
      const r = await cmcFetch<{ data?: { id: number; slug: string; symbol: string; name: string }[] }>(
        `/v1/cryptocurrency/map?symbol=${encodeURIComponent(q.toUpperCase())}&limit=25`,
      );
      const seen = new Set<string>();
      return (r.data ?? []).flatMap((c) => {
        const identity = `${c.symbol.toUpperCase()}|${c.name.toLowerCase()}`;
        if (seen.has(identity)) return [];
        seen.add(identity);
        return [{
          id: c.slug,
          symbol: c.symbol.toUpperCase(),
          name: c.name,
          image: `https://s2.coinmarketcap.com/static/img/coins/64x64/${c.id}.png`,
          chg: null,
          remote: true,
        }];
      });
    }
  });

