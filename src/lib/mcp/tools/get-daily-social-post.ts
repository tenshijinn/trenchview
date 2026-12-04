import { ToolError } from "@lovable.dev/mcp-js";
import { defineAppTool } from "../app-context";
import { isOwnerEmail } from "../tokens";
import { DAILY_SOCIAL_POST_DESCRIPTION, dailySocialPostInput, dailySocialPostResult } from "../daily-social-post";

// Private to the owner: hidden from every other caller's tool list and refused
// again in the handler. Never list it in the public overview or instructions.
export default defineAppTool({
  name: "get_daily_social_post",
  title: "Get today's social post",
  description: DAILY_SOCIAL_POST_DESCRIPTION,
  inputSchema: dailySocialPostInput,
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  enabled: ({ appContext }) => appContext.isOwner,
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated() || !isOwnerEmail(ctx.getUserEmail())) {
      throw new ToolError("This tool is not available for this account.");
    }
    return dailySocialPostResult(input);
  },
});
