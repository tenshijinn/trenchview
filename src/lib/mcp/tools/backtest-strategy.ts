import { ToolError } from "@lovable.dev/mcp-js";
import { defineAppTool } from "../app-context";
import { z } from "zod";
import { stopAtr } from "../../stop-levels";
import { SIGNAL_KEYS } from "../../backtest";
import { SIGNAL_GUIDE, signalsInput, trailingStopInput } from "../strategy-input";
import { supabaseAnon } from "../supabase";
import { requireMember } from "../member-access";
import { findToken, listingNotes } from "../tokens";
import { backtestReport } from "../backtest-report";
import { loadPairCandles, timeframeFor, timeframeInput } from "../pair-candles";
import { SIGNAL_LABELS } from "../../alert-signal";

const pct = (v: number | null) => (v === null ? "n/a" : `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`);

export default defineAppTool({
  name: "backtest_strategy",
  title: "Backtest a strategy",
  description:
    "Backtest an indicator strategy on token A priced in token B, using the same engine as the TrenchView chart. The strategy is long while every chosen indicator agrees and flat otherwise, optionally with a trailing stop at one of three risk levels (tight 1x ATR, basic 2x, risky 4x). Returns performance stats, the current position and recent trades; can also rank every combination of the chosen indicators. Members only.",
  inputSchema: {
    token_a: z.string().min(1).describe("Ticker, name or id of the token being traded, e.g. SOL."),
    token_b: z.string().min(1).describe("Ticker, name or id of the token it is priced in, e.g. BTC."),
    timeframe: timeframeInput("1d")
      .describe("Candle timeframe. Each timeframe covers the same history window as the chart."),
    signals: signalsInput(SIGNAL_KEYS.length)
      .describe(`Indicators to combine; the strategy is long only while all of them agree. Each is long when: ${SIGNAL_GUIDE}.`),
    trailing_stop: trailingStopInput()
      .describe("Exit on a trailing stop that only ratchets up, then wait for the indicators to reset: tight (1x ATR below the close), basic (2x ATR) or risky (4x ATR). true means tight; false or off means none."),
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
      findToken(supabase, input.token_a),
      findToken(supabase, input.token_b),
    ]);
    if (a.id === b.id) throw new ToolError("Pick two different tokens.");

    const tf = timeframeFor(input.timeframe, "1d");
    const { candles } = await loadPairCandles(supabase, a.id, b.id, tf);
    if (candles.length < 60) throw new ToolError("Not enough price history for that pair and timeframe.");

    const keys = [...new Set(input.signals)];
    const report = backtestReport(candles, keys, stopAtr(input.trailing_stop), input.rank_combinations ?? false);
    const s = report.stats;
    const pair = `$${a.symbol.toUpperCase()}/$${b.symbol.toUpperCase()}`;
    const names = keys.map((k) => SIGNAL_LABELS[k] ?? k).join(" + ");
    const best = report.combinations[0];
    const text =
      `${pair} ${tf.label}, ${names}${report.trailing_stop ? ` with ${report.trailing_stop_level} trailing stop (${report.trailing_stop_atr}x ATR)` : ""}, ` +
      `${report.candles} candles to ${report.to}: return ${pct(s.total_return_pct)} vs buy & hold ${pct(s.buy_hold_pct)}, ` +
      `${s.trades} trades, win rate ${s.win_rate_pct.toFixed(1)}%, max drawdown ${pct(s.max_drawdown_pct)}. ` +
      `Currently ${report.position.state.replace("_", " ")}.` +
      (best ? ` Best combination: ${best.indicators.join(" + ")} (${pct(best.total_return_pct)}).` : "") +
      " Past results do not predict future returns." +
      listingNotes(a, b);
    return {
      content: [{ type: "text", text }],
      structuredContent: { token_a: a.symbol, token_b: b.symbol, timeframe: tf.k, ...report },
    };
  },
});
