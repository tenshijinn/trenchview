// Shared candle loading for the agent tools: stored history first, then the
// live price feeds when a timeframe has never been opened or has gone stale.
import { ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import type { supabaseAnon } from "./supabase";
import { buildRatio, TIMEFRAMES, type Timeframe } from "@/lib/market";
import { historyKeys, sourceFromKey, SOURCE_NAMES, type MarketSource } from "@/lib/market-sources";
import type { DbClient } from "@/lib/market-feed.server";

// Read from the chart's own timeframe list, so a timeframe added to the chart
// is accepted by every agent tool without a second list to update.
export const TIMEFRAME_KEYS = TIMEFRAMES.map((t) => t.k) as [string, ...string[]];
export type TimeframeKey = string;

export const timeframeInput = (fallback: TimeframeKey) => z.enum(TIMEFRAME_KEYS).default(fallback);

export function timeframeFor(key: string | undefined, fallback: TimeframeKey): Timeframe {
  const tf = TIMEFRAMES.find((t) => t.k === (key ?? fallback)) ?? TIMEFRAMES.find((t) => t.k === fallback);
  if (!tf) throw new ToolError("Unknown timeframe.");
  return tf;
}

type Anon = ReturnType<typeof supabaseAnon>;
type Points = [number, number][];
export type SideSeries = { prices: Points; volumes: Points; source: MarketSource | null };
type Row = { points: Points | null; volumes: Points | null; updated_at: string; days: string };

const LIVE_BUDGET_MS = 9000;

async function loadSide(supabase: Anon, id: string, days: string): Promise<SideSeries | null> {
  const { data } = await supabase
    .from("market_series")
    .select("points,volumes,updated_at,days")
    .eq("token_id", id)
    .in("days", historyKeys(days))
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const row = data as Row | null;
  const stored: SideSeries | null = row?.points?.length
    ? { prices: row.points, volumes: row.volumes ?? [], source: sourceFromKey(row.days) }
    : null;

  // Server-only module, loaded on demand so the tool list builds without it.
  const feed = await import("@/lib/market-feed.server");
  if (stored && row && Date.now() - Date.parse(row.updated_at) <= feed.seriesTtl(days)) return stored;

  // Read-only refresh: prices come straight from the feeds and are not written
  // back, because agent tools only ever hold the public read key.
  const live = await Promise.race([
    feed.fetchLiveSeries(supabase as unknown as DbClient, id, days).catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), LIVE_BUDGET_MS)),
  ]);
  if (!live) return stored;
  return {
    prices: live.series.prices ?? [],
    volumes: live.series.total_volumes ?? live.series.volumes ?? [],
    source: live.source,
  };
}

/** Loads ratio candles for a pair; each token/window is fetched once per tool call. */
export function pairLoader(supabase: Anon) {
  const memo = new Map<string, Promise<SideSeries | null>>();
  const side = (id: string, days: string) => {
    const key = `${id}:${days}`;
    let task = memo.get(key);
    if (!task) {
      task = loadSide(supabase, id, days);
      memo.set(key, task);
    }
    return task;
  };
  return async (aId: string, bId: string, days: string, bucketSec: number) => {
    const [a, b] = await Promise.all([side(aId, days), side(bId, days)]);
    if (!a || !b) return null;
    return { candles: buildRatio(a, b, bucketSec), sources: { a: a.source, b: b.source } };
  };
}

export async function loadPairCandles(supabase: Anon, aId: string, bId: string, tf: Timeframe) {
  const loaded = await pairLoader(supabase)(aId, bId, String(tf.days), tf.bucket);
  if (!loaded) {
    throw new ToolError("No price history is available for that pair and timeframe right now. Try again shortly.");
  }
  return loaded;
}

export const sourceName = (s: MarketSource | null) => (s ? SOURCE_NAMES[s] : "unknown");
