import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseAnon } from "../supabase";
import { requireMember, resolveToken } from "../tokens";

export default defineTool({
  name: "create_alert",
  title: "Create a signal alert",
  description:
    "Create a signal alert on a token pair for the signed-in account. Members only.",
  inputSchema: {
    token_a: z.string().min(1).describe("Ticker, name or id of the first token."),
    token_b: z.string().min(1).describe("Ticker, name or id of the second token."),
    timeframe: z.enum(["5m", "15m", "1h", "4h", "12h", "1d", "1w", "1M"]).default("1d"),
    kind: z
      .enum(["ema_cross", "sma200", "supertrend", "rsi", "macd", "bollinger", "ratio_move"])
      .default("ema_cross")
      .describe("Signal to watch."),
    notify_email: z.boolean().default(true),
    notify_telegram: z.boolean().default(false),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  handler: async (input, ctx) => {
    const supabase = await requireMember(ctx);
    const anon = supabaseAnon();
    const [a, b] = await Promise.all([
      resolveToken(anon, input.token_a),
      resolveToken(anon, input.token_b),
    ]);
    if (!a) throw new ToolError(`Unknown token: ${input.token_a}`);
    if (!b) throw new ToolError(`Unknown token: ${input.token_b}`);

    const { data, error } = await supabase
      .from("alerts")
      .insert({
        user_id: ctx.getUserId(),
        token_a: a.id,
        token_b: b.id,
        symbol_a: a.symbol,
        symbol_b: b.symbol,
        timeframe: input.timeframe ?? "1d",
        kind: input.kind ?? "ema_cross",
        config: {},
        notify_email: input.notify_email ?? true,
        notify_telegram: input.notify_telegram ?? false,
      })
      .select("id")
      .maybeSingle();
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [
        {
          type: "text",
          text: `Alert created for $${a.symbol}/$${b.symbol} on ${input.timeframe ?? "1d"} (${input.kind ?? "ema_cross"}).`,
        },
      ],
      structuredContent: { id: (data as { id: string } | null)?.id ?? null },
    };
  },
});
