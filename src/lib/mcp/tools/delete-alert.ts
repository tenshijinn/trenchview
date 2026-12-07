import { defineAppTool } from "../app-context";
import { z } from "zod";
import { requireMember } from "../member-access";

export default defineAppTool({
  name: "delete_alert",
  title: "Delete a signal alert",
  description: "Delete one of the signed-in account's signal alerts by id. Members only.",
  inputSchema: { id: z.string().uuid().describe("Alert id from list_alerts.") },
  annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  handler: async ({ id }, ctx) => {
    await (await requireMember(ctx)).deleteAlert(id);
    return { content: [{ type: "text", text: `Alert ${id} deleted.` }] };
  },
});
