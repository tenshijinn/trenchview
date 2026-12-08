import { ToolError } from "@lovable.dev/mcp-js";
import { defineAppTool } from "../app-context";
import { z } from "zod";
import { supabaseAnon } from "../supabase";
import { requireMember } from "../member-access";
import { findToken, listingNotes } from "../tokens";
import { loadPairCandles, sourceName, timeframeFor, timeframeInput } from "../pair-candles";
import { windowSummary } from "../period-changes";

const num = (v: number) => Number(v.toPrecision(8));
const iso = (sec: number) => new Date(sec * 1000).toISOString();
const signed = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;

export default defineAppTool({
  name: "get_ratio_candles",
  title: "Get ratio candles",
  description:
    "Return the most recent candles (open, high, low, close, volume) of token A priced in token B on any timeframe from 5 minutes to 1 month, so individual moves, swings and momentum can be inspected. Candles are oldest first and the last one may still be forming. Members only.",
  inputSchema: {
    token_a: z.string().min(1).describe("Ticker, name or id of the first token, e.g. SOL. Smaller tokens and tokenized stocks outside the main list are found by exact ticker or CoinGecko id."),
    token_b: z.string().min(1).describe("Ticker, name or id of the token it is priced in, e.g. BTC."),
    timeframe: timeframeInput("1h").describe(
      "Candle size. History available: 5m and 15m cover about the last day, 1h the last week, 4h the last month, 12h the last 3 months, 1d the last year, 1w and 1M the last 2 years.",
    ),
    limit: z.number().int().min(1).max(500).default(100).describe("How many of the most recent candles to return."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ token_a, token_b, timeframe, limit }, ctx) => {
    await requireMember(ctx);
    const supabase = supabaseAnon();
    const [a, b] = await Promise.all([findToken(supabase, token_a), findToken(supabase, token_b)]);
    if (a.id === b.id) throw new ToolError("Pick two different tokens.");

    const tf = timeframeFor(timeframe, "1h");
    const { candles: all, sources } = await loadPairCandles(supabase, a.id, b.id, tf);
    const recent = all.slice(-(limit ?? 100));
    const summary = windowSummary(recent);
    if (!summary) throw new ToolError("Not enough price history for that pair and timeframe.");

    const rows = recent.map((c) => ({
      time: iso(c.time),
      open: num(c.open),
      high: num(c.high),
      low: num(c.low),
      close: num(c.close),
      volume_usd_a: Math.round(c.volume),
      ...(c.usdA != null ? { usd_a: num(c.usdA) } : {}),
      ...(c.usdB != null ? { usd_b: num(c.usdB) } : {}),
    }));
    const first = rows[0]!;
    const last = rows[rows.length - 1]!;
    const pair = `$${a.symbol.toUpperCase()}/$${b.symbol.toUpperCase()}`;
    const text =
      `${pair} ${tf.label}, ${rows.length} candles from ${first.time} to ${last.time} (UTC, candle open times): ` +
      `${signed(summary.change_pct)} across the window, high ${num(summary.high)}, low ${num(summary.low)}, ` +
      `latest ${last.close}. Prices are ${a.symbol.toUpperCase()} in ${b.symbol.toUpperCase()}; ` +
      `feeds: ${sourceName(sources.a)} / ${sourceName(sources.b)}.\n` +
      "time,open,high,low,close\n" +
      rows.map((r) => `${r.time},${r.open},${r.high},${r.low},${r.close}`).join("\n") +
      listingNotes(a, b);
    return {
      content: [{ type: "text", text }],
      structuredContent: {
        token_a: a.symbol,
        token_b: b.symbol,
        timeframe: tf.k,
        count: rows.length,
        from: first.time,
        to: last.time,
        change_pct: summary.change_pct,
        high: num(summary.high),
        low: num(summary.low),
        feed_a: sourceName(sources.a),
        feed_b: sourceName(sources.b),
        candles: rows,
      },
    };
  },
});
