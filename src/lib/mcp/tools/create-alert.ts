import { ToolError } from "@lovable.dev/mcp-js";
import { defineAppTool } from "../app-context";
import { z } from "zod";
import { STOP_KEYS, stopConfig } from "../../stop-levels";
import { supabaseAnon } from "../supabase";
import { requireMember } from "../member-access";
import { findToken, listingNotes } from "../tokens";
import { alertLabel, alertSignalKeys, cleanSignals, MAX_ALERT_SIGNALS } from "../../alert-signal";

export default defineAppTool({
  name: "create_alert",
  title: "Create a signal alert",
  description:
    "Create a signal alert on a token pair for the signed-in account. Combine up to 5 indicators (the alert fires when all agree), optionally with a trailing stop. Members only.",
  inputSchema: {
    token_a: z.string().min(1).describe("Ticker, name or id of the first token. Smaller tokens and tokenized stocks outside the main list are found by exact ticker or CoinGecko id."),
    token_b: z.string().min(1).describe("Ticker, name or id of the second token."),
    timeframe: z.enum(["5m", "15m", "1h", "4h", "12h", "1d", "1w", "1M"]).default("1d"),
    kind: z
      .enum(["ema_cross", "sma200", "supertrend", "rsi", "macd", "bollinger", "ratio_move"])
      .optional()
      .describe("Legacy single signal, or ratio_move. Prefer `signals`."),
    signals: z
      .array(z.enum(["ema", "sma", "bb", "supertrend", "usd-anchor", "vwap", "rsi", "macd", "adx"]))
      .min(1)
      .max(MAX_ALERT_SIGNALS)
      .optional()
      .describe("1 to 5 indicators to combine; the alert fires a buy only when all of them agree."),
    trailing_stop: z
      .union([z.boolean(), z.enum(STOP_KEYS)])
      .default(false)
      .describe("Also send an exit message when a trailing stop is hit: tight (1x ATR below the close), basic (2x ATR) or risky (4x ATR). true means tight; false or off means none."),
    notify_email: z.boolean().default(true),
    notify_telegram: z.boolean().default(false),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  handler: async (input, ctx) => {
    const access = await requireMember(ctx);
    const anon = supabaseAnon();
    const [a, b] = await Promise.all([
      findToken(anon, input.token_a),
      findToken(anon, input.token_b),
    ]);

    const isMove = !input.signals && input.kind === "ratio_move";
    const signals = cleanSignals(input.signals ?? alertSignalKeys(input.kind ?? "ema_cross", {}));
    if (!isMove && !signals.length) throw new ToolError("Pick between 1 and 5 indicators.");
    const kind = isMove ? "ratio_move" : "signals";
    const config = isMove ? { pct: 10 } : { signals, trailingStop: stopConfig(input.trailing_stop) };

    const id = await access.createAlert({
      token_a: a.id,
      token_b: b.id,
      symbol_a: a.symbol,
      symbol_b: b.symbol,
      timeframe: input.timeframe ?? "1d",
      kind,
      config,
      notify_email: input.notify_email ?? true,
      notify_telegram: input.notify_telegram ?? false,
    });
    return {
      content: [
        {
          type: "text",
          text: `Alert created for $${a.symbol}/$${b.symbol} on ${input.timeframe ?? "1d"} (${alertLabel(kind, config)}).${listingNotes(a, b)}`,
        },
      ],
      structuredContent: { id },
    };
  },
});
