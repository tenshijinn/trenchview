// Serves the member tools to a caller presenting a personal API key. The key
// is resolved to its owner by a key-checked database function before any tool
// runs; an unknown or revoked key gets a 401 and never reaches a tool.
import { defineMcp, ToolContext, type ToolHandlerResult } from "@lovable.dev/mcp-js";
import { createTanStackMcpHandler } from "@lovable.dev/mcp-js/stacks/tanstack";
import type { AppContext, KeyCaller } from "./app-context";
import { memberTools } from "./member-tools";
import { supabaseAnon } from "./supabase";

type WhoAmI = {
  uid: string;
  email: string | null;
  sub_status: string | null;
  sub_source: string | null;
  sub_period_end: string | null;
};

export async function resolveKeyCaller(key: string): Promise<KeyCaller | null> {
  const { data, error } = await supabaseAnon().rpc("agent_key_whoami", { _key: key });
  if (error) throw new Error(`Key lookup failed: ${error.message}`);
  const row = ((data ?? []) as WhoAmI[])[0];
  if (!row) return null;
  const subscription =
    row.sub_status && row.sub_source && row.sub_period_end
      ? { status: row.sub_status, source: row.sub_source, current_period_end: row.sub_period_end }
      : null;
  return { key, userId: row.uid, email: row.email, subscription };
}

function rejected(): Response {
  return Response.json(
    {
      jsonrpc: "2.0",
      id: null,
      error: {
        code: -32001,
        message:
          "This TrenchView API key is not valid or has been revoked. Create a new one in TrenchView under Connect AI.",
      },
    },
    { status: 401, headers: { "cache-control": "no-store" } },
  );
}

type MemberHandler = (args: unknown, ctx: ToolContext<AppContext>) => ToolHandlerResult | Promise<ToolHandlerResult>;

// The SDK only builds per-caller context for sign-in callers, so each member
// tool is re-exposed here with this request's key caller attached to its context.
function toolsFor(caller: KeyCaller) {
  const appContext: AppContext = { isOwner: false, keyCaller: caller };
  return memberTools.map((tool) => {
    const run = tool.handler as MemberHandler;
    return {
      name: tool.name,
      title: tool.title,
      description: tool.description,
      inputSchema: tool.inputSchema,
      ...(tool.annotations ? { annotations: tool.annotations } : {}),
      handler: (args: unknown, ctx: ToolContext) =>
        run(
          args,
          new ToolContext<AppContext>(
            undefined,
            { signal: ctx.signal, sendProgress: (update) => ctx.progress(update) },
            appContext,
          ),
        ),
    };
  });
}

export async function handleAgentKeyMcp(request: Request, key: string): Promise<Response> {
  const caller = await resolveKeyCaller(key);
  if (!caller) return rejected();
  // Built per request so the tools only ever see this request's caller.
  const mcp = defineMcp({
    name: "trenchorsview",
    title: "TrenchView",
    version: "0.1.0",
    instructions:
      "Tools for TrenchView (https://trenchview.app), which charts any crypto token priced in another token (A/B ratio) so traders can see which asset is stronger and when to rotate. You are connected with the account owner's personal API key. Every tool except `get_membership` requires an active TrenchView membership ($15/month). Use `list_top_gainers` for the 24h leaderboard, `compare_tokens` to see which of two tokens is stronger (with 1h, 4h, 24h, 7d and 30d moves), `get_ratio_candles` for candle-by-candle history on any timeframe from 5m to 1M, `backtest_strategy` to test an indicator strategy on a pair, and `list_alerts` / `create_alert` / `delete_alert` to manage the account's signal alerts. Tokens can be given by ticker, name or CoinGecko id; smaller tokens and tokenized stocks outside the main list (e.g. Robinhood's PYPL) are found by exact ticker, and the result names the listing used. TrenchView provides signals and analysis only; it never holds funds or places trades. For Trending runner alerts use kind trending_runner and token_b as the actual initial holding. ROTATE sells trade.sell and buys trade.buy; never add an automatic USDC fallback. Check get_runner_status, deduplicate IDs durably, reject expired unexecuted signals, and acknowledge_runner_signal only after final settlement with a transaction reference (or rejected when definitely unexecuted). See https://trenchview.app/docs/alerts#hermes.",
    tools: toolsFor(caller),
  });
  const serve = createTanStackMcpHandler(mcp, { trustForwardedHost: true, trustForwardedProto: true });
  return serve({ request });
}
