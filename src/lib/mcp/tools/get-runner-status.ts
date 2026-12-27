import { z } from "zod";
import { defineAppTool } from "../app-context";
import { requireMember } from "../member-access";

export default defineAppTool({
  name: "get_runner_status", title: "Get runner holding and pending rotation",
  description: "Check the account's agent-reported holding, pending rotation and last acknowledgement before executing a Trending runner signal. A pending webhook is not proof a swap completed. Members only.",
  inputSchema: { alert_id: z.string().uuid() },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ alert_id }, ctx) => {
    const status = await (await requireMember(ctx)).runnerStatus(alert_id);
    return { content: [{ type: "text", text: JSON.stringify(status ?? { status: "not_initialized" }) }], structuredContent: { status: JSON.parse(JSON.stringify(status)) } };
  },
});