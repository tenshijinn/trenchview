import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Candle } from "./indicators";
import { buildRatio, TIMEFRAMES } from "./market";
import { resolveRange, sliceToRange } from "./history-range";
import { FREE_LP_LIMIT, lpFeedFor, lpSeries, lpStats, parseLpId, type LpPool, type LpStats } from "./lp";
import { poolInfo, poolOhlcv, searchPools, trendingPools } from "./lp.server";

async function memberNow() {
  const { isMember, optionalUserId } = await import("./auth.server");
  return isMember(await optionalUserId());
}

/** Trending pools. Free accounts can chart the first few; the rest need a membership. */
export const getLpPools = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ pools: LpPool[]; error: string | null }> => {
    try {
      const pools = await trendingPools();
      if (await memberNow()) return { pools, error: null };
      return { pools: pools.map((p, i) => (i < FREE_LP_LIMIT ? p : { ...p, locked: true })), error: null };
    } catch {
      return { pools: [], error: "Pool data is unavailable right now." };
    }
  },
);

export const searchLpPools = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ q: z.string().min(2).max(80) }).parse(d))
  .handler(async ({ data }): Promise<LpPool[]> => {
    // Search is a membership feature, as it is for tokens.
    if (!(await memberNow())) return [];
    try {
      return await searchPools(data.q.trim());
    } catch {
      return [];
    }
  });

export type LpChart = {
  candles: Candle[];
  pools: { a: LpPool | null; b: LpPool | null };
  stats: { a: LpStats | null; b: LpStats | null };
};

export const getLpChart = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ a: z.string().min(3).max(260), b: z.string().min(3).max(260), tf: z.string().min(1).max(4), range: z.string().max(4).optional() }).parse(d))
  .handler(async ({ data }): Promise<LpChart> => {
    const a = parseLpId(data.a);
    const b = parseLpId(data.b);
    const tf = TIMEFRAMES.find((t) => t.k === data.tf);
    const range = tf ? resolveRange(data.range, tf.bucket, true) : null;
    const feed = tf ? lpFeedFor(data.tf, tf.bucket, range ? range.days : null) : undefined;
    if (!a || !b || !tf || !feed) throw new Error("Unknown pool or timeframe");
    if (data.a === data.b) throw new Error("Choose two different pools");

    if (!(await memberNow())) {
      const free = new Set((await trendingPools()).slice(0, FREE_LP_LIMIT).map((p) => p.id));
      if (!free.has(data.a) || !free.has(data.b)) throw new Error("This pool pair requires membership; select the current free pools.");
    }

    const stats = async (p: { network: string; address: string }) =>
      poolOhlcv(p.network, p.address, "day", 1, "token", 30)
        .then((rows) => lpStats([...rows].sort((x, y) => (x[0] ?? 0) - (y[0] ?? 0)).map((r) => r[4] ?? 0)))
        .catch(() => null);
    const info = (p: { network: string; address: string }) => poolInfo(p.network, p.address).catch(() => null);

    const [rowsA, rowsB, infoA, infoB, statsA, statsB] = await Promise.all([
      poolOhlcv(a.network, a.address, feed.unit, feed.aggregate, "usd", 1000),
      poolOhlcv(b.network, b.address, feed.unit, feed.aggregate, "usd", 1000),
      info(a),
      info(b),
      stats(a),
      stats(b),
    ]);
    return {
      candles: sliceToRange(buildRatio(lpSeries(rowsA), lpSeries(rowsB), tf.bucket), range, Date.now() / 1000),
      pools: { a: infoA, b: infoB },
      stats: { a: statsA, b: statsB },
    };
  });
