import { z } from "zod";
import { ToolError } from "@lovable.dev/mcp-js";
import { defineAppTool } from "../app-context";
import { requireMember } from "../member-access";

export default defineAppTool({
  name: "acknowledge_runner_signal", title: "Confirm or reject a runner rotation",
  description: "Report the outcome of the account's pending Trending runner signal. Use executed ONLY after the swap's final successful settlement, with its transaction reference; this advances the tracked holding. Use rejected when you definitely did not trade. If execution is uncertain, do not acknowledge: reconcile it first. Repeated confirmation of the same id is idempotent. Members only.",
  inputSchema: { alert_id: z.string().uuid(), signal_id: z.string().uuid(), outcome: z.enum(["executed", "rejected"]), transaction: z.string().min(8).max(500).optional() },
  annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
  handler: async ({ alert_id, signal_id, outcome, transaction }, ctx) => {
    if (outcome === "executed" && !transaction) throw new ToolError("Provide the completed transaction reference.");
    const result = await (await requireMember(ctx)).acknowledgeRunner(alert_id, signal_id, outcome, transaction ?? null);
    return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: { result: JSON.parse(JSON.stringify(result)) } };
  },
});