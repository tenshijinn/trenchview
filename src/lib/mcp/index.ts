import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listTopGainers from "./tools/list-top-gainers";
import compareTokens from "./tools/compare-tokens";
import backtestStrategy from "./tools/backtest-strategy";
import getMembership from "./tools/get-membership";
import listAlerts from "./tools/list-alerts";
import createAlert from "./tools/create-alert";
import deleteAlert from "./tools/delete-alert";
import getDailySocialPost from "./tools/get-daily-social-post";
import type { AppContext } from "./app-context";
import { isOwnerEmail } from "./tokens";

// The OAuth issuer must be the direct Supabase host; the project ref is the only
// value that survives publish unchanged.
const projectRef = import.meta.env['VITE_SUPABASE_PROJECT_ID'] ?? "project-ref-unset";

export default defineMcp<AppContext>({
  name: "trenchorsview",
  title: "TrenchView",
  version: "0.1.0",
  instructions:
    "A public, unauthenticated overview of this server (capabilities, tools, connection steps) is at https://trenchview.app/mcp-info. TrenchView (https://trenchview.app) is a relative-strength charting platform: it charts any crypto token priced in another token (A/B ratio) instead of USD, so traders can see which asset is stronger and when to rotate. This is an MCP server reached over Streamable HTTP with OAuth 2.1; the user signs in with their TrenchView account. Tools for TrenchView, which charts any token against any other. Every tool except `get_membership` requires a signed-in account with an active TrenchView membership ($15/month). Use `list_top_gainers` for the 24h leaderboard, `compare_tokens` to see which of two tokens is stronger, `backtest_strategy` to test an indicator strategy on a pair, and `list_alerts` / `create_alert` / `delete_alert` to manage the signed-in user's signal alerts.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  // Decides per caller which tools exist; the owner-only tool stays hidden from everyone else.
  createAppContext: ({ auth }) => ({ isOwner: auth.isAuthenticated() && isOwnerEmail(auth.getUserEmail()) }),
  tools: [listTopGainers, compareTokens, backtestStrategy, getMembership, listAlerts, createAlert, deleteAlert, getDailySocialPost],
});
