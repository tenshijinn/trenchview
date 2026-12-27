import { defineAppTool } from "../app-context";
import { z } from "zod";
import { requireMember } from "../member-access";

export default defineAppTool({
  name: "get_recent_signals",
  title: "Get recent alert signals",
  description:
    "Return fired signals newest first, including Trending runner rotate signals. Rotate carries action ROTATE, trade.sell (held runner), trade.buy (replacement), expiry and requires_acknowledgement. Check get_runner_status before trading; history includes already executed or rejected signals. Confirm completed swaps with acknowledge_runner_signal. Fixed-pair buy/exit/stop_hit and ratio-move signals retain their existing meanings. Pass since for newer signals. Members only.",
  inputSchema: {
    since: z.string().datetime({ offset: true }).optional().describe("ISO time; only signals fired after it are returned."),
    limit: z.number().int().min(1).max(100).default(20).describe("How many signals to return at most."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ since, limit }, ctx) => {
    const rows = await (await requireMember(ctx)).listSignals(since ?? null, limit ?? 20);
    const signals = rows.map((r) => ({
      ...(r.payload && typeof r.payload === "object" && !Array.isArray(r.payload) ? (r.payload as Record<string, unknown>) : {}),
      id: r.id,
      alert_id: r.alert_id,
      signal: r.signal,
      fired_at: r.created_at,
    }));
    const text = signals.length
      ? signals
          .map((s) => {
            const p = s as Record<string, unknown>;
            return `${s.fired_at} — ${String(p["pair"] ?? "?")} ${String(p["timeframe"] ?? "")} ${s.signal}${p["ratio"] != null ? ` at ${String(p["ratio"])}` : ""}`;
          })
          .join("\n")
      : since
        ? "No new signals since then."
        : "No signals have fired yet.";
    return { content: [{ type: "text", text }], structuredContent: { signals: JSON.parse(JSON.stringify(signals)) } };
  },
});
