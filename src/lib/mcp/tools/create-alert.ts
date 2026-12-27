import { ToolError } from "@lovable.dev/mcp-js";
import { defineAppTool } from "../app-context";
import { z } from "zod";
import { stopConfig } from "../../stop-levels";
import { SIGNAL_GUIDE, signalsInput, trailingStopInput } from "../strategy-input";
import { timeframeInput } from "../pair-candles";
import { supabaseAnon } from "../supabase";
import { requireMember } from "../member-access";
import { findToken, listingNotes } from "../tokens";
import { alertLabel, alertSignalKeys, cleanSignals, MAX_ALERT_SIGNALS } from "../../alert-signal";

export default defineAppTool({
  name: "create_alert",
  title: "Create a signal alert",
  description:
    "Create an alert on any chart timeframe. Use kind trending_runner and token_b as the actual starting holding for automatic runner-to-runner ROTATE signals; omit token_a. A leading replacement must rise against the holding and all selected indicators must agree. Never automatically exits into USDC. Confirm each completed swap with acknowledge_runner_signal before the next rotation. Or use a fixed token pair with indicators/trailing stop or ratio_move. Deliver by email, Telegram and/or webhook. Members only.",
  inputSchema: {
    token_a: z.string().min(1).optional().describe("First token for fixed-pair alerts; omit for trending_runner, which selects the leading runner automatically."),
    token_b: z.string().min(1).describe("Second token for fixed pairs; for trending_runner, the actual token currently held, used to seed tracking."),
    timeframe: timeframeInput("1d").describe("Candle timeframe the signal is read on. Alerts are checked every five minutes on every timeframe."),
    kind: z
      .enum(["ema_cross", "sma200", "supertrend", "rsi", "macd", "bollinger", "ratio_move", "trending_runner"])
      .optional()
      .describe("Legacy single signal, ratio_move, or trending_runner for direct runner-to-runner rotation. Supply signals for trending_runner."),
    signals: signalsInput(MAX_ALERT_SIGNALS)
      .optional()
      .describe(`1 to 5 indicators to combine; the alert fires a buy only when all of them agree. Each is long when: ${SIGNAL_GUIDE}.`),
    pct: z
      .number()
      .min(0.1)
      .max(1000)
      .default(10)
      .describe("For kind ratio_move only: the percentage move of A against B, up or down, that fires the alert."),
    trailing_stop: trailingStopInput()
      .describe("Also send an exit message when a trailing stop is hit: tight (1x ATR below the close), basic (2x ATR) or risky (4x ATR). true means tight; false or off means none."),
    notify_email: z.boolean().default(true),
    notify_telegram: z.boolean().default(false),
    notify_webhook: z
      .boolean()
      .default(false)
      .describe("Also post the full signal to the account's webhook address. Needs an address saved with `set_alert_webhook` or on the Alerts page."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  handler: async (input, ctx) => {
    const access = await requireMember(ctx);
    const anon = supabaseAnon();
    const trending = input.kind === "trending_runner";
    if (!trending && !input.token_a) throw new ToolError("Provide token_a for a fixed-pair alert.");
    const [a, b] = await Promise.all([
      trending ? Promise.resolve({ id: "trending:leader", symbol: "RUNNER", name: "Trending runner" }) : findToken(anon, input.token_a!),
      findToken(anon, input.token_b),
    ]);

    const isMove = !input.signals && input.kind === "ratio_move";
    const signals = cleanSignals(input.signals ?? alertSignalKeys(input.kind ?? "ema_cross", {}));
    if (!isMove && !signals.length) throw new ToolError("Pick between 1 and 5 indicators.");
    const kind = trending ? "trending_runner" : isMove ? "ratio_move" : "signals";
    const config = isMove ? { pct: input.pct ?? 10 } : { signals, trailingStop: stopConfig(input.trailing_stop) };
    const notifyWebhook = input.notify_webhook ?? false;
    if (notifyWebhook && !(await access.getWebhook())) {
      throw new ToolError("No webhook address is saved yet. Save one with set_alert_webhook first.");
    }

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
      notify_webhook: notifyWebhook,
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
