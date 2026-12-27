import { auth, defineMcp } from "@lovable.dev/mcp-js";
import { memberTools } from "./member-tools";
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
    "A public, unauthenticated overview of this server (capabilities, tools, connection steps) is at https://trenchview.app/mcp-info. TrenchView (https://trenchview.app) is a relative-strength charting platform: it charts any crypto token priced in another token (A/B ratio) instead of USD, so traders can see which asset is stronger and when to rotate. This is an MCP server reached over Streamable HTTP; the user either signs in with their TrenchView account (OAuth 2.1) or sends a personal API key from Connect AI as the Bearer token. Tools for TrenchView, which charts any token against any other. Every tool except `get_membership` requires a signed-in account with an active TrenchView membership ($15/month). Use `list_top_gainers` for the 24h leaderboard, `compare_tokens` to see which of two tokens is stronger (with 1h, 4h, 24h, 7d and 30d moves), `get_ratio_candles` for candle-by-candle history on any timeframe from 5m to 1M, `backtest_strategy` to test an indicator strategy on a pair, and `list_alerts` / `create_alert` / `delete_alert` to manage the signed-in user's signal alerts on any timeframe. Alerts accept every chart indicator and trailing-stop level, and each fired signal is kept: read them with `get_recent_signals`, or have them pushed to the user's own https endpoint with `set_alert_webhook` (HMAC-SHA256 signed) so an agent is woken by a signal instead of polling. Tokens can be given by ticker, name or CoinGecko id; smaller tokens and tokenized stocks outside the main list (e.g. Robinhood's PYPL) are found by exact ticker, and the result names the listing used. For Trending runner alerts use kind trending_runner and token_b as the actual initial holding. ROTATE sells trade.sell and buys trade.buy; never add an automatic USDC fallback. Check get_runner_status, deduplicate IDs durably, reject expired unexecuted signals, and acknowledge_runner_signal only after final settlement with a transaction reference (or rejected when definitely unexecuted). See https://trenchview.app/docs/alerts#hermes.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  // Decides per caller which tools exist; the owner-only tool stays hidden from everyone else.
  createAppContext: ({ auth }) => ({ isOwner: auth.isAuthenticated() && isOwnerEmail(auth.getUserEmail()) }),
  tools: [...memberTools, getDailySocialPost],
});
