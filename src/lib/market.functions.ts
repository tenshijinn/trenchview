import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { buildRatio, TIMEFRAMES, type Series, type Token } from "./market";
import type { Candle } from "./indicators";

const CG = "https://api.coingecko.com/api/v3";

const cache = new Map<string, { ts: number; data: unknown }>();

async function cgFetch<T>(path: string, ttlMs: number): Promise<T> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.ts < ttlMs) return hit.data as T;

  const key = process.env["COINGECKO_API_KEY"];
  const headers: Record<string, string> = { accept: "application/json" };
  if (key) headers["x-cg-demo-api-key"] = key;

  let lastErr = "";
  for (let i = 0; i < 3; i++) {
    const res = await fetch(CG + path, { headers });
    if (res.ok) {
      const data = (await res.json()) as T;
      cache.set(path, { ts: Date.now(), data });
      return data;
    }
    lastErr = String(res.status);
    if (res.status !== 429) break;
    await new Promise((r) => setTimeout(r, 900 * (i + 1)));
  }
  if (hit) return hit.data as T;
  throw new Error("CoinGecko error " + lastErr);
}

type MarketRow = {
  id: string;
  symbol: string;
  name: string;
  image: string;
  price_change_percentage_24h: number | null;
};

const toToken = (c: MarketRow): Token => ({
  id: c.id,
  symbol: (c.symbol || "").toUpperCase(),
  name: c.name,
  image: c.image,
  chg: c.price_change_percentage_24h ?? null,
});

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
    const [a, b] = await Promise.all([
      cgFetch<Series>(url(data.a), ttl),
      cgFetch<Series>(url(data.b), ttl),
    ]);
    return buildRatio(
      { prices: a.prices || [], volumes: a.total_volumes || [] },
      { prices: b.prices || [], volumes: b.total_volumes || [] },
      tf.bucket,
    );
  });
