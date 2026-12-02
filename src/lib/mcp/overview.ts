// Public, unauthenticated overview served to plain GET requests on /mcp.
// MCP protocol requests (which carry the mcp-protocol-version header) are
// handled by the SDK handler in src/routes/mcp.ts — this document is only for
// agents, crawlers and humans who fetch the endpoint without speaking MCP.

export const MCP_OVERVIEW = {
  name: "TrenchView",
  url: "https://trenchview.app",
  description:
    "TrenchView is a relative-strength charting platform for crypto. It charts any token priced in another token (an A/B ratio) instead of USD, so traders can see which asset is stronger and when to rotate between them.",
  mcp: {
    endpoint: "https://trenchview.app/mcp",
    overview: "https://trenchview.app/mcp-info",
    transport: "streamable-http",
    authentication: {
      type: "oauth2.1",
      note:
        "Connect this endpoint as a remote MCP server in your client. The client will open a TrenchView sign-in and approval window. Do not fetch this URL directly or paste it into a chat message — register it in the client's MCP/server settings.",
      metadata: "https://trenchview.app/.well-known/oauth-protected-resource",
    },
    access:
      "An active TrenchView membership ($15/month) is required for every tool except get_membership.",
  },
  tools: [
    {
      name: "list_top_gainers",
      summary: "The 24h top-gainers leaderboard used to pick chart pairs.",
    },
    {
      name: "compare_tokens",
      summary:
        "Compare two tokens against each other (A priced in B) to see which is stronger over a timeframe.",
    },
    {
      name: "backtest_strategy",
      summary:
        "Backtest a strategy on a token pair combining indicators (e.g. EMA, RSI, Supertrend), optionally with a trailing stop, and rank indicator combinations.",
    },
    {
      name: "get_membership",
      summary: "Check the signed-in account's TrenchView membership status.",
    },
    {
      name: "list_alerts",
      summary: "List the signed-in account's signal alerts.",
    },
    {
      name: "create_alert",
      summary:
        "Create a signal alert on a token pair combining up to 5 indicators (e.g. EMA, RSI, Supertrend), optionally with a trailing stop, delivered by email or Telegram.",
    },
    {
      name: "delete_alert",
      summary: "Delete one of the signed-in account's signal alerts by id.",
    },
  ],
  examples: {
    hermes: "hermes mcp add trenchview https://trenchview.app/mcp",
    generic_config: {
      mcp_servers: {
        trenchview: {
          url: "https://trenchview.app/mcp",
          auth: "oauth",
        },
      },
    },
  },
} as const;
