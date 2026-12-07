import { ToolError } from "@lovable.dev/mcp-js";
import { defineAppTool } from "../app-context";
import { z } from "zod";
import { supabaseAnon } from "../supabase";
import { requireMember } from "../member-access";
import { resolveToken } from "../tokens";
import { backtestReport } from "../backtest-report";
import { buildRatio, TIMEFRAMES } from "@/lib/market";
import { historyKeys } from "@/lib/market-sources";
import { SIGNAL_LABELS } from "../../alert-signal";

type SeriesRow = { points: [number, number][]; volumes: [number, number][] };

const pct = (v: number | null) => (v === null ? "n/a" : `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`);

export default defineAppTool({
  name: "backtest_strategy",
  title: "Backtest a strategy",
  description:
    "Backtest an indicator strategy on token A priced in token B, using the same engine as the TrenchView chart. The strategy is long while every chosen indicator agrees and flat otherwise, optionally with a 1x ATR trailing stop. Returns performance stats, the current position and recent trades; can also rank every combination of the chosen indicators. Members only.",
  inputSchema: {
    token_a: z.string().min(1).describe("Ticker, name or id of the token being traded, e.g. SOL."),
    token_b: z.string().min(1).describe("Ticker, name or id of the token it is priced in, e.g. BTC."),
    timeframe: z
      .enum(["5m", "15m", "1h", "4h", "12h", "1d", "1w", "1M"])
      .default("1d")
      .describe("Candle timeframe. Each timeframe covers the same history window as the chart."),
    signals: z
      .array(z.enum(["ema", "sma", "bb", "supertrend", "usd-anchor", "vwap", "rsi", "macd", "adx"]))
      .min(1)
      .max(9)
      .describe("Indicators to combine; the strategy is long only while all of them agree."),
    trailing_stop: z
      .boolean()
      .default(false)
      .describe("Exit on a 1x ATR trailing stop that only ratchets up, then wait for the indicators to reset."),
    rank_combinations: z
      .boolean()
      .default(false)
      .describe("Also backtest every subset of `signals` and return the 10 best by total return."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (input, ctx) => {
    await requireMember(ctx);
    const supabase = supabaseAnon();
    const [a, b] = await Promise.all([
      resolveToken(supabase, input.token_a),
      resolveToken(supabase, input.token_b),
    ]);
    if (!a) throw new ToolError(`Unknown token: ${input.token_a}`);
    if (!b) throw new ToolError(`Unknown token: ${input.token_b}`);
    if (a.id === b.id) throw new ToolError("Pick two different tokens.");

    const tf = TIMEFRAMES.find((t) => t.k === (input.timeframe ?? "1d")) ?? TIMEFRAMES[5]!;
    const load = async (id: string) => {
      const { data } = await supabase
        .from("market_series")
        .select("points,volumes")
        .eq("token_id", id)
        .in("days", historyKeys(String(tf.days)))
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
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
    if (candles.length < 60) throw new ToolError("Not enough price history for that pair and timeframe.");

    const keys = [...new Set(input.signals)];
    const report = backtestReport(candles, keys, input.trailing_stop ?? false, input.rank_combinations ?? false);
    const s = report.stats;
    const pair = `$${a.symbol.toUpperCase()}/$${b.symbol.toUpperCase()}`;
    const names = keys.map((k) => SIGNAL_LABELS[k] ?? k).join(" + ");
    const best = report.combinations[0];
    const text =
      `${pair} ${tf.label}, ${names}${report.trailing_stop ? " with trailing stop" : ""}, ` +
      `${report.candles} candles to ${report.to}: return ${pct(s.total_return_pct)} vs buy & hold ${pct(s.buy_hold_pct)}, ` +
      `${s.trades} trades, win rate ${s.win_rate_pct.toFixed(1)}%, max drawdown ${pct(s.max_drawdown_pct)}. ` +
      `Currently ${report.position.state.replace("_", " ")}.` +
      (best ? ` Best combination: ${best.indicators.join(" + ")} (${pct(best.total_return_pct)}).` : "") +
      " Past results do not predict future returns.";
    return {
      content: [{ type: "text", text }],
      structuredContent: { token_a: a.symbol, token_b: b.symbol, timeframe: tf.k, ...report },
    };
  },
});
