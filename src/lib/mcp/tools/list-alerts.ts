import { defineTool } from "@lovable.dev/mcp-js";
import { requireMember } from "../tokens";
import { alertLabel } from "../../alert-signal";

export default defineTool({
  name: "list_alerts",
  title: "List signal alerts",
  description:
    "List the signal alerts belonging to the signed-in TrenchView account. Members only.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    const supabase = await requireMember(ctx);
    const { data, error } = await supabase
      .from("alerts")
      .select("id,symbol_a,symbol_b,timeframe,kind,config,enabled,last_fired_at")
      .order("created_at", { ascending: false });
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const rows = (data ?? []) as Array<{
      id: string;
      symbol_a: string;
      symbol_b: string;
      timeframe: string;
      kind: string;
      config: Record<string, string | number | boolean | null | string[]> | null;
      enabled: boolean;
    }>;
    const text = rows.length
      ? rows
          .map(
            (r) =>
              `${r.id} — $${r.symbol_a}/$${r.symbol_b} ${r.timeframe} ${alertLabel(r.kind, r.config)}${r.enabled ? "" : " (paused)"}`,
          )
          .join("\n")
      : "No alerts yet.";
    return { content: [{ type: "text", text }], structuredContent: { alerts: rows } };
  },
});
