import { defineAppTool } from "../app-context";
import { requireMember } from "../member-access";
import { alertLabel } from "../../alert-signal";

export default defineAppTool({
  name: "list_alerts",
  title: "List signal alerts",
  description:
    "List the signal alerts belonging to the signed-in TrenchView account, with each alert's current state (long, flat, stopped, up, down) and delivery channels. Use `get_recent_signals` for what has fired. Members only.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    const rows = await (await requireMember(ctx)).listAlerts();
    const text = rows.length
      ? rows
          .map(
            (r) =>
              `${r.id} — $${r.symbol_a}/$${r.symbol_b} ${r.timeframe} ${alertLabel(r.kind, r.config)}${r.last_state ? ` — now ${r.last_state}` : ""}${r.notify_webhook ? " [webhook]" : ""}${r.enabled ? "" : " (paused)"}`,
          )
          .join("\n")
      : "No alerts yet.";
    return { content: [{ type: "text", text }], structuredContent: { alerts: rows } };
  },
});
