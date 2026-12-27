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
      options: [
        {
          type: "oauth2.1",
          note:
            "For clients that can open a browser window (Claude, ChatGPT and similar): register this endpoint as a remote MCP server and the client opens a TrenchView sign-in and approval window.",
          metadata: "https://trenchview.app/.well-known/oauth-protected-resource",
        },
        {
          type: "api-key",
          header: "Authorization: Bearer tv_...",
          note:
            "For chat-based or headless agents (Hermes and similar): the user creates a personal API key in TrenchView under Connect AI → Hermes & others and gives it to the agent. Send it as the Bearer token on every request to the endpoint. Ask the user for their key; never guess one.",
        },
      ],
    },
    access:
      "An active TrenchView membership ($15/month) is required for every tool except get_membership.",
  },
  tools: [
    { name: "get_runner_status", summary: "Check the agent-reported holding, pending rotation and last acknowledgement before trading." },
    { name: "acknowledge_runner_signal", summary: "Confirm a settled runner swap with its transaction reference, or reject an unexecuted signal; only confirmation advances the holding." },
    {
      name: "list_top_gainers",
      summary: "The 24h top-gainers leaderboard used to pick chart pairs.",
    },
    {
      name: "compare_tokens",
      summary:
        "Compare two tokens against each other (A priced in B) to see which is stronger over a timeframe, with the 1h, 4h, 24h, 7d and 30d moves.",
    },
    {
      name: "get_ratio_candles",
      summary:
        "Recent open/high/low/close candles of token A priced in token B on any timeframe from 5 minutes to 1 month.",
    },
    {
      name: "backtest_strategy",
      summary:
        "Backtest a strategy on a token pair combining indicators (e.g. EMA, RSI, Supertrend), optionally with a tight, basic or risky trailing stop (1x, 2x or 4x ATR), and rank indicator combinations.",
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
        "Create fixed-pair indicator/percentage alerts, or trending_runner alerts with token_b as the starting holding for runner-to-runner ROTATE signals; choose up to five indicators, trailing stop, timeframe and delivery channels.",
    },
    {
      name: "delete_alert",
      summary: "Delete one of the signed-in account's signal alerts by id.",
    },
    {
      name: "get_recent_signals",
      summary:
        "The signals the account's alerts have fired, with pair, timeframe, ratio and USD prices, trailing stop, indicator states and backtest figures; pass `since` to get only new ones.",
    },
    {
      name: "set_alert_webhook",
      summary:
        "Save the https address alerts post to when they fire (JSON, HMAC-SHA256 signed when a secret is given) and send a test delivery.",
    },
    {
      name: "get_alert_webhook",
      summary: "Show the saved webhook address and whether deliveries are signed.",
    },
    {
      name: "remove_alert_webhook",
      summary: "Delete the saved webhook address.",
    },
  ],
  examples: {
    api_key_config: {
      mcp_servers: {
        trenchview: {
          url: "https://trenchview.app/mcp",
          headers: { Authorization: "Bearer <the user's tv_ API key>" },
        },
      },
    },
    oauth_config: {
      mcp_servers: {
        trenchview: {
          url: "https://trenchview.app/mcp",
          auth: "oauth",
        },
      },
    },
  },
} as const;
