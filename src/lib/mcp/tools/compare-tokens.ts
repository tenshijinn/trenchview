import { ToolError } from "@lovable.dev/mcp-js";
import { defineAppTool } from "../app-context";
import { z } from "zod";
import { supabaseAnon } from "../supabase";
import { requireMember } from "../member-access";
import { buildRatio, TIMEFRAMES } from "@/lib/market";
import { historyKeys } from "@/lib/market-sources";

type SeriesRow = { points: [number, number][]; volumes: [number, number][] };

async function resolveToken(
  supabase: ReturnType<typeof supabaseAnon>,
  query: string,
): Promise<{ id: string; symbol: string } | null> {
  const q = query.trim();
  const { data } = await supabase
    .from("market_tokens")
    .select("id,symbol,name,market_cap")
    .or(`id.eq.${q},symbol.ilike.${q},name.ilike.${q}`)
    .order("market_cap", { ascending: false, nullsFirst: false })
    .limit(1);
  const row = (data ?? [])[0] as { id: string; symbol: string } | undefined;
  return row ?? null;
}

export default defineAppTool({
  name: "compare_tokens",
  title: "Compare two tokens",
  description:
    "Compare token A against token B (not against fiat) and report which is stronger over a timeframe. Members only.",
  inputSchema: {
    token_a: z.string().min(1).describe("Ticker, name or id of the first token, e.g. SOL."),
    token_b: z.string().min(1).describe("Ticker, name or id of the second token, e.g. BTC."),
    timeframe: z
      .enum(["5m", "15m", "1h", "4h", "12h", "1d", "1w", "1M"])
      .default("1d")
      .describe("Candle timeframe for the comparison."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ token_a, token_b, timeframe }, ctx) => {
    await requireMember(ctx);
    const supabase = supabaseAnon();
    const [a, b] = await Promise.all([
      resolveToken(supabase, token_a),
      resolveToken(supabase, token_b),
    ]);
    if (!a) throw new ToolError(`Unknown token: ${token_a}`);
    if (!b) throw new ToolError(`Unknown token: ${token_b}`);

    const tf = TIMEFRAMES.find((t) => t.k === (timeframe ?? "1d")) ?? TIMEFRAMES[5]!;
    const days = String(tf.days);
    const load = async (id: string) => {
      const { data } = await supabase
        .from("market_series")
        .select("points,volumes")
        .eq("token_id", id)
        .in("days", historyKeys(days))
        .order("updated_at", { ascending: false }).limit(1).maybeSingle();
      const row = data as SeriesRow | null;
      return row ? { prices: row.points ?? [], volumes: row.volumes ?? [] } : null;
    };
    const [sa, sb] = await Promise.all([load(a.id), load(b.id)]);
    if (!sa || !sb) {
      throw new ToolError(
        "No cached price history for that pair and timeframe yet. Open the pair on TrenchView once, then retry.",
      );
    }
    const candles = buildRatio(sa, sb, tf.bucket);
    if (candles.length < 2) throw new ToolError("Not enough price history for that timeframe.");

    const first = candles[0]!.close;
    const last = candles[candles.length - 1]!.close;
    const pct = first ? ((last - first) / first) * 100 : 0;
    const direction = pct >= 0 ? "up" : "down";
    const text =
      `$${a.symbol} is ${direction} ${Math.abs(pct).toFixed(2)}% against $${b.symbol} ` +
      `over the ${candles.length} most recent ${tf.label} candles. ` +
      `Current ratio: ${last.toPrecision(6)} ${a.symbol}/${b.symbol}.`;
    return {
      content: [{ type: "text", text }],
      structuredContent: {
        token_a: a.symbol,
        token_b: b.symbol,
        timeframe: tf.k,
        change_pct: pct,
        ratio: last,
        candles: candles.length,
      },
    };
  },
});
