import { defineAppTool } from "../app-context";
import { memberStatus } from "../member-access";

export default defineAppTool({
  name: "get_membership",
  title: "Get membership status",
  description:
    "Check whether the signed-in TrenchView account has an active membership. The other tools require one.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    const status = await memberStatus(ctx);
    if (!status.signedIn) {
      return { content: [{ type: "text", text: "Not signed in." }], isError: true };
    }
    if (status.owner) {
      return {
        content: [{ type: "text", text: "Owner account — full access to every feature." }],
        structuredContent: { member: true, subscription: null },
      };
    }
    const row = status.subscription;
    const text = row
      ? `Member (${row.source}, ${row.status}) — access until ${row.current_period_end}.`
      : "No active membership. Free plan: top 3 tokens only.";
    return {
      content: [{ type: "text", text }],
      structuredContent: { member: Boolean(row), subscription: row ? { ...row } : null },
    };
  },
});
