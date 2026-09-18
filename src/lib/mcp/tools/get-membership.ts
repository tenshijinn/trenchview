import { defineTool } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "../supabase";
import { isOwnerEmail } from "../tokens";

export default defineTool({
  name: "get_membership",
  title: "Get membership status",
  description:
    "Check whether the signed-in TrenchorsView account has an active membership. The other tools require one.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    if (!ctx.isAuthenticated()) {
      return { content: [{ type: "text", text: "Not signed in." }], isError: true };
    }
    if (isOwnerEmail(ctx.getUserEmail())) {
      return {
        content: [{ type: "text", text: "Owner account — full access to every feature." }],
        structuredContent: { member: true, subscription: null },
      };
    }
    const supabase = supabaseForUser(ctx);
    const { data, error } = await supabase
      .from("subscriptions")
      .select("status,source,current_period_end")
      .in("status", ["active", "trialing", "past_due"])
      .gt("current_period_end", new Date().toISOString())
      .order("current_period_end", { ascending: false })
      .limit(1);
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const row = (data ?? [])[0] as
      | { status: string; source: string; current_period_end: string }
      | undefined;
    const text = row
      ? `Member (${row.source}, ${row.status}) — access until ${row.current_period_end}.`
      : "No active membership. Free plan: top 3 tokens only.";
    return { content: [{ type: "text", text }], structuredContent: { member: Boolean(row), subscription: row ?? null } };
  },
});
