import { defineAppTool } from "../app-context";
import { requireMember } from "../member-access";

export default defineAppTool({
  name: "get_alert_webhook",
  title: "Get the alert webhook",
  description:
    "Show the webhook address the signed-in account's alerts post to, and whether deliveries are signed. The signing secret itself is never returned. Members only.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    const hook = await (await requireMember(ctx)).getWebhook();
    return {
      content: [
        {
          type: "text",
          text: hook
            ? `Alerts post to ${hook.url} (${hook.has_secret ? "signed with HMAC-SHA256" : "unsigned"}).`
            : "No webhook address is saved.",
        },
      ],
      structuredContent: { webhook: hook ? { url: hook.url, signed: hook.has_secret } : null },
    };
  },
});
