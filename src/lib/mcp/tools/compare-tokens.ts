import { ToolError } from "@lovable.dev/mcp-js";
import { defineAppTool } from "../app-context";
import { z } from "zod";
import { supabaseAnon } from "../supabase";
import { requireMember } from "../member-access";
import { findToken, listingNotes } from "../tokens";
import { pairLoader, timeframeFor, timeframeInput } from "../pair-candles";
import { changeOver } from "../period-changes";

// Look-back periods reported with every comparison, each read from the finest
// history window that covers it.
const PERIODS = [
  { k: "1h", seconds: 3600, days: "1", bucket: 300 },
  { k: "4h", seconds: 14400, days: "1", bucket: 300 },
  { k: "24h", seconds: 86400, days: "1", bucket: 300 },
  { k: "7d", seconds: 604800, days: "30", bucket: 3600 },
  { k: "30d", seconds: 2592000, days: "30", bucket: 3600 },
] as const;

const signed = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;

export default defineAppTool({
  name: "compare_tokens",
  title: "Compare two tokens",
  description:
    "Compare token A against token B (not against fiat) and report which is stronger over a timeframe, plus A's move against B over the last 1h, 4h, 24h, 7d and 30d. Use `get_ratio_candles` for the candle-by-candle detail. Members only.",
  inputSchema: {
    token_a: z.string().min(1).describe("Ticker, name or id of the first token, e.g. SOL. Smaller tokens and tokenized stocks outside the main list are found by exact ticker or CoinGecko id."),
    token_b: z.string().min(1).describe("Ticker, name or id of the second token, e.g. BTC."),
    timeframe: timeframeInput("1d").describe(
      "Candle timeframe for the headline comparison; smaller timeframes cover a shorter window (5m and 15m about a day, 1h a week, 4h a month, 1d a year).",
    ),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ token_a, token_b, timeframe }, ctx) => {
    await requireMember(ctx);
    const supabase = supabaseAnon();
    const [a, b] = await Promise.all([
      findToken(supabase, token_a),
      findToken(supabase, token_b),
    ]);
    if (a.id === b.id) throw new ToolError("Pick two different tokens.");

    const tf = timeframeFor(timeframe, "1d");
    const load = pairLoader(supabase);
    const [main, ...periodLoads] = await Promise.all([
      load(a.id, b.id, String(tf.days), tf.bucket),
      // A missing short-term window leaves that figure empty instead of failing the comparison.
      ...PERIODS.map((p) => load(a.id, b.id, p.days, p.bucket).catch(() => null)),
    ]);
    if (!main) {
      throw new ToolError("No price history is available for that pair and timeframe right now. Try again shortly.");
    }
    const candles = main.candles;
    if (candles.length < 2) throw new ToolError("Not enough price history for that timeframe.");

    const changes: Record<string, number | null> = {};
    PERIODS.forEach((p, i) => {
      const loaded = periodLoads[i];
      changes[p.k] = loaded ? changeOver(loaded.candles, p.seconds) : null;
    });

    const first = candles[0]!.close;
    const last = candles[candles.length - 1]!.close;
    const pct = first ? ((last - first) / first) * 100 : 0;
    const direction = pct >= 0 ? "up" : "down";
    const moves = PERIODS.map((p) => {
      const v = changes[p.k];
      return `${p.k} ${v == null ? "n/a" : signed(v)}`;
    }).join(", ");
    const text =
      `$${a.symbol} is ${direction} ${Math.abs(pct).toFixed(2)}% against $${b.symbol} ` +
      `over the ${candles.length} most recent ${tf.label} candles. ` +
      `Current ratio: ${last.toPrecision(6)} ${a.symbol}/${b.symbol}. ` +
      `Recent moves of ${a.symbol} against ${b.symbol}: ${moves}.` +
      listingNotes(a, b);
    return {
      content: [{ type: "text", text }],
      structuredContent: {
        token_a: a.symbol,
        token_b: b.symbol,
        timeframe: tf.k,
        change_pct: pct,
        ratio: last,
        candles: candles.length,
        period_changes_pct: changes,
      },
    };
  },
});
