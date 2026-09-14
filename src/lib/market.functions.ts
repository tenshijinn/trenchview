import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { buildRatio, TIMEFRAMES, type Series, type Token } from "./market";
import type { Candle } from "./indicators";

const CG = "https://api.coingecko.com/api/v3";

const cache = new Map<string, { ts: number; data: unknown }>();
const inflight = new Map<string, Promise<unknown>>();

// CoinGecko's free tier rate-limits hard, so serialise requests with a gap.
let chain: Promise<unknown> = Promise.resolve();
let lastCall = 0;
let rateLimitedUntil = 0;
const MIN_GAP = 600;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function queue<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(async () => {
    const wait = MIN_GAP - (Date.now() - lastCall);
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

  const key = process.env["COINGECKO_API_KEY"];
  const headers: Record<string, string> = {
    accept: "application/json",
    // CoinGecko rejects requests without a User-Agent with a 403.
    "user-agent": "Mozilla/5.0 (compatible; TrenchingView/1.0)",
  };
  if (key) headers["x-cg-demo-api-key"] = key;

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
        res = await fetch(CG + path, { headers });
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


type MarketRow = {
  id: string;
  symbol: string;
  name: string;
  image: string;
  price_change_percentage_24h: number | null;
};

type TrendingResponse = {
  coins: Array<{
    item: {
      id: string;
      name: string;
      symbol: string;
      large: string;
      score: number;
      data?: { price_change_percentage_24h?: { usd?: number } };
    };
  }>;
};

export type TrendingPair = {
  tokenA: Token;
  tokenB: Token;
  ratioChange24h: number | null;
};

const toToken = (c: MarketRow): Token => ({
  id: c.id,
  symbol: (c.symbol || "").toUpperCase(),
  name: c.name,
  image: c.image,
  chg: c.price_change_percentage_24h ?? null,
});

export const getTrendingPair = createServerFn({ method: "GET" }).handler(
  async (): Promise<TrendingPair> => {
    const result = await cgFetch<TrendingResponse>("/search/trending", 10 * 60 * 1000);
    const ranked = (result.coins || [])
      .map(({ item }) => item)
      .sort((a, b) => a.score - b.score);
    const first = ranked[0];
    const second = ranked[1];
    if (!first || !second) throw new Error("Trending token data is unavailable right now.");

    const toTrendingToken = (item: (typeof ranked)[number]): Token => ({
      id: item.id,
      symbol: item.symbol.toUpperCase(),
      name: item.name,
      image: item.large,
      chg: item.data?.price_change_percentage_24h?.usd ?? null,
    });
    const changeA = first.data?.price_change_percentage_24h?.usd;
    const changeB = second.data?.price_change_percentage_24h?.usd;
    const ratioChange24h =
      typeof changeA === "number" && typeof changeB === "number" && changeB > -100
        ? ((1 + changeA / 100) / (1 + changeB / 100) - 1) * 100
        : null;

    return {
      tokenA: toTrendingToken(first),
      tokenB: toTrendingToken(second),
      ratioChange24h,
    };
  },
);

export const getTrendingList = createServerFn({ method: "GET" }).handler(
  async (): Promise<Token[]> => {
    const result = await cgFetch<TrendingResponse>("/search/trending", 10 * 60 * 1000);
    return (result.coins || [])
      .map(({ item }) => item)
      .sort((a, b) => a.score - b.score)
      .map((item) => ({
        id: item.id,
        symbol: item.symbol.toUpperCase(),
        name: item.name,
        image: item.large,
        chg: item.data?.price_change_percentage_24h?.usd ?? null,
      }));
  },
);

export const getUniverse = createServerFn({ method: "GET" }).handler(async (): Promise<Token[]> => {
  const base =
    "/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&sparkline=false&price_change_percentage=24h&page=";
  const p1 = await cgFetch<MarketRow[]>(base + "1", 10 * 60 * 1000);
  let p2: MarketRow[] = [];
  try {
    p2 = await cgFetch<MarketRow[]>(base + "2", 10 * 60 * 1000);
  } catch {
    /* optional */
  }
  return [...p1, ...p2].map(toToken);
});

export const searchTokens = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ q: z.string().min(2).max(64) }).parse(d))
  .handler(async ({ data }): Promise<Token[]> => {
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
  });

export const getRatioCandles = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z.object({ a: z.string().min(1), b: z.string().min(1), tf: z.string().min(1) }).parse(d),
  )
  .handler(async ({ data }): Promise<Candle[]> => {
    const tf = TIMEFRAMES.find((t) => t.k === data.tf) ?? TIMEFRAMES[2]!;
    const ttl = tf.bucket < 3600 ? 60 * 1000 : 5 * 60 * 1000;
    const url = (id: string) =>
      `/coins/${encodeURIComponent(id)}/market_chart?vs_currency=usd&days=${tf.days}`;
    let a: Series;
    let b: Series;
    try {
      [a, b] = await Promise.all([
        cgFetch<Series>(url(data.a), ttl),
        cgFetch<Series>(url(data.b), ttl),
      ]);
    } catch (error) {
      // A temporary upstream throttle is an expected empty state, not an
      // application error. Returning no candles keeps the route mounted so
      // the client can retry without triggering the root error boundary.
      if (error instanceof Error && error.message.includes("rate limited")) return [];
      throw error;
    }
    return buildRatio(
      { prices: a.prices || [], volumes: a.total_volumes || [] },
      { prices: b.prices || [], volumes: b.total_volumes || [] },
      tf.bucket,
    );
  });
