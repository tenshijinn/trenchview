import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { requireMember } from "../tokens";

export default defineTool({
  name: "delete_alert",
  title: "Delete a signal alert",
  description: "Delete one of the signed-in account's signal alerts by id. Members only.",
  inputSchema: { id: z.string().uuid().describe("Alert id from list_alerts.") },
  annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  handler: async ({ id }, ctx) => {
    const supabase = await requireMember(ctx);
    const { error } = await supabase.from("alerts").delete().eq("id", id);
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return { content: [{ type: "text", text: `Alert ${id} deleted.` }] };
  },
});
