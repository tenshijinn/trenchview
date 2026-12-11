import { defineAppTool } from "../app-context";
import { requireMember } from "../member-access";

export default defineAppTool({
  name: "remove_alert_webhook",
  title: "Remove the alert webhook",
  description:
    "Delete the signed-in account's webhook address. Alerts keep running and keep their email and Telegram delivery; webhook deliveries stop. Members only.",
  inputSchema: {},
  annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    await (await requireMember(ctx)).deleteWebhook();
    return { content: [{ type: "text", text: "Webhook removed." }] };
  },
});
