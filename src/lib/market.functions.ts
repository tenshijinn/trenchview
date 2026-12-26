import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { buildRatio, TIMEFRAMES, type Token } from "./market";
import { rangeFetchDays, resolveRange, sliceToRange } from "./history-range";
import type { Candle } from "./indicators";
import { hyperliquidMarkets, hyperliquidDelisted } from "./hyperliquid.server";
import type { MarketSource } from "./market-sources";
import { cgFetch, loadRangeSeries, loadSeries, readDb, STALE_REFRESH_BUDGET_MS, writeDb } from "./market-feed.server";


type MarketRow = {
  id: string;
  symbol: string;
  name: string;
  image: string;
  price_change_percentage_24h: number | null;
  total_volume: number | null;
  market_cap: number | null;
  current_price?: number | null;
};

function dedupeMarketRows(rows: MarketRow[]): MarketRow[] {
  return [...new Map(rows.map(row => [row.id, row])).values()];
}

type TokenRow = {
  id: string;
  symbol: string;
  name: string;
  image: string;
  chg_24h: number | null;
  total_volume: number | null;
  market_cap: number | null;
  price?: number | null;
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
  price: r.price ?? null,
  rank: r.rank,
  source: r.id.startsWith("hl:") ? "hyperliquid" : "coingecko",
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
    if (!rows.length) return;

    const db = await writeDb();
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
        price: r.current_price ?? null,
        rank: ranks.get(r.id) ?? null,
        updated_at: now,
      })),
      { onConflict: "id" },
    );
    const hl = (await hyperliquidMarkets().catch(() => [])).filter(token => !token.delisted);
    if (hl.length) {
      const saved = await db.from("market_tokens").upsert(hl.map(token => ({
        id: token.id, symbol: token.symbol, name: token.name, image: "",
        chg_24h: token.chg, total_volume: token.volume, market_cap: null, price: token.price > 0 ? token.price : null,
        rank: null, updated_at: now,
      })), { onConflict: "id" });
      if (saved.error) console.error("Hyperliquid catalog cache failed", saved.error.message);
    }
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
      const cols = "id,symbol,name,image,chg_24h,total_volume,market_cap,price,rank,updated_at";
      // Ranked gainers are read separately so low-cap runners aren't cut by the market-cap limit.
      const [ranked, top, hyper] = await Promise.all([
        db.from("market_tokens").select(cols).not("image", "like", "%coinmarketcap.com%").not("rank", "is", null).order("rank").limit(300),
        db.from("market_tokens").select(cols)
          .not("image", "like", "%coinmarketcap.com%")
          .order("market_cap", { ascending: false, nullsFirst: false }).limit(600),
        db.from("market_tokens").select(cols).like("id", "hl:%").limit(2000),
      ]);
      const seen = new Set<string>();
      return [...(ranked.data ?? []), ...(top.data ?? []), ...(hyper.data ?? [])].filter((r) =>
        seen.has(r.id) ? false : (seen.add(r.id), true),
      ) as (TokenRow & { updated_at: string })[];
    };

    let rows = await read();
    const newest = rows.reduce((m, r) => Math.max(m, Date.parse(r.updated_at)), 0);
    const stale = !rows.length || Date.now() - newest > TOKENS_TTL || !rows.some(row => row.id.startsWith("hl:"));

    if (stale) {
      if (!rows.length) {
        // Nothing stored yet — the first visitor has to wait for one fill.
        await refreshTokens();
        rows = await read();
      } else {
        await Promise.race([refreshTokens(), new Promise((r) => setTimeout(r, STALE_REFRESH_BUDGET_MS))]);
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

export const getRatioCandles = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z.object({ a: z.string().min(1), b: z.string().min(1), tf: z.string().min(1), range: z.string().max(4).optional(), deep: z.boolean().optional() }).parse(d),
  )
  .handler(async ({ data }): Promise<{ candles: Candle[]; sourceA: MarketSource | null; sourceB: MarketSource | null; delistedIds: string[] }> => {
    const tf = TIMEFRAMES.find((t) => t.k === data.tf) ?? TIMEFRAMES[2];
    if (!tf) throw new Error("Unknown timeframe");
    const range = resolveRange(data.range, tf.bucket, data.deep === true);
    const days = range ? rangeFetchDays(range, tf.bucket) : String(tf.days);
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
      if (!allowed.has(data.a) || !allowed.has(data.b)) throw new Error("This pair requires membership; select the current free gainers.");
    }

    const [a, b, delistedIds] = await Promise.all([
      loadRangeSeries(db, data.a, days),
      loadRangeSeries(db, data.b, days),
      hyperliquidDelisted([data.a, data.b]),
    ]);
    return { candles: a && b ? sliceToRange(buildRatio(a, b, tf.bucket), range, Date.now() / 1000) : [], sourceA: a?.source ?? null, sourceB: b?.source ?? null, delistedIds };
  });

export const searchTokens = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ q: z.string().min(2).max(64) }).parse(d))
  .handler(async ({ data }): Promise<Token[]> => {
    // Search is a membership feature.
    const { isMember, optionalUserId } = await import("./auth.server");
    if (!(await isMember(await optionalUserId()))) return [];
    const [cg, hl] = await Promise.allSettled([
      cgFetch<{ coins: { id: string; symbol: string; name: string; thumb: string; large: string }[] }>(
        "/search?query=" + encodeURIComponent(data.q), 5 * 60 * 1000,
      ),
      hyperliquidMarkets(),
    ]);
    const q = data.q.toLowerCase();
    const hyper: Token[] = hl.status === "fulfilled" ? hl.value
      .filter(token => !token.delisted && (token.symbol.toLowerCase().includes(q) || token.name.toLowerCase().includes(q)))
      .slice(0, 50) : [];
    const coins: Token[] = cg.status === "fulfilled" ? cg.value.coins.slice(0, 25).map(c => ({
      id: c.id, symbol: c.symbol.toUpperCase(), name: c.name, image: c.large || c.thumb,
      chg: null, remote: true, source: "coingecko",
    })) : [];
    return [...coins, ...hyper];
  });
