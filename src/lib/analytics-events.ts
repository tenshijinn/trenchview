/**
 * The one list of activity TrenchView counts for its business reports.
 * To report on a new feature: add a line here and call `track("<name>")` where the
 * visitor uses it. The Notion sync picks the new name up on its next run.
 */
export type EventInfo = { label: string; group: string; variants?: Record<string, string> };

export const ANALYTICS_EVENTS = {
  page_view: { label: "Page views", group: "Acquisition" },
  chart_opened: {
    label: "Charts opened",
    group: "Charts",
    variants: {
      token_token: "Token vs token charts",
      token_stock: "Token vs stock charts",
      stock_stock: "Stock vs stock charts",
      lp_lp: "LP vs LP comparisons",
    },
  },
  tyranno_enabled: { label: "Tyranno Trenches switched on", group: "Tyranno Trenches" },
  backtest_run: { label: "Backtests performed", group: "Charts" },
  alert_dialog_opened: { label: "Add alert opened", group: "Alerts" },
  watchlist_opened: { label: "Watchlist opened", group: "Watchlist" },
  community_opened: { label: "Twitter Takes (Community) opened", group: "Community" },
  tracking_opened: { label: "Wallet Tracker opened", group: "Tyranno Trenches" },
  holders_opened: { label: "Holder Tracker opened", group: "Tyranno Trenches" },
  news_opened: { label: "News marker opened", group: "Tyranno Trenches" },
  swap_opened: { label: "Drag-n-Swap opened", group: "Swap" },
  swap_started: { label: "Swaps started (handed to wallet or exchange)", group: "Swap" },
  trade_link_opened: { label: "Hyperliquid trade link opened", group: "Swap" },
  share_opened: { label: "Share chart opened", group: "Community" },
  connect_ai_opened: { label: "Connect AI opened", group: "AI agents" },
} as const satisfies Record<string, EventInfo>;

export type AnalyticsEvent = keyof typeof ANALYTICS_EVENTS;

/** Features counted from saved records and server counters rather than browser activity. */
export const DERIVED_FEATURES: Record<string, EventInfo> = {
  alert_created: { label: "Alerts created", group: "Alerts" },
  alert_triggered: { label: "Alerts triggered", group: "Alerts" },
  watchlist_added: { label: "Pairs added to watchlist", group: "Watchlist" },
  community_post_pinned: { label: "Twitter Takes pinned to a chart", group: "Community" },
  wallet_tracked: { label: "Wallets added to Wallet Tracker", group: "Tyranno Trenches" },
  agent_key_created: { label: "AI agent keys created", group: "AI agents" },
  mcp_request: { label: "AI agent (MCP) tool calls", group: "AI agents" },
};

export function isAnalyticsEvent(name: string): name is AnalyticsEvent {
  return Object.prototype.hasOwnProperty.call(ANALYTICS_EVENTS, name);
}

/** Display name and group for a reported feature key (`event` or `event:variant`). Unknown keys keep their own name. */
export function featureInfo(key: string): { label: string; group: string } {
  const [event = "", variant] = key.split(":");
  const info: EventInfo | undefined = isAnalyticsEvent(event) ? ANALYTICS_EVENTS[event] : DERIVED_FEATURES[event];
  if (!info) return { label: key, group: "Other" };
  if (!variant) return { label: info.label, group: info.group };
  return { label: info.variants?.[variant] ?? `${info.label} (${variant})`, group: info.group };
}

/** Tokenised stocks are recognised from the listing's own id or name; everything else counts as a token. */
export function assetKind(token: { id: string; name?: string | null }): "stock" | "token" {
  return /xstock|tokeni[sz]ed[- ]stock|ondo[- ]tokeni[sz]ed/i.test(`${token.id} ${token.name ?? ""}`) ? "stock" : "token";
}

export function chartKind(a: { id: string; name?: string | null }, b: { id: string; name?: string | null }, lp: boolean): string {
  if (lp) return "lp_lp";
  const stocks = [a, b].filter((t) => assetKind(t) === "stock").length;
  return stocks === 2 ? "stock_stock" : stocks === 1 ? "token_stock" : "token_token";
}

/** Preview and local hosts are the owner building and testing, never customers. */
export function isInternalHost(host: string): boolean {
  const h = host.toLowerCase().replace(/:\d+$/, "");
  return h === "" || h === "localhost" || h === "127.0.0.1" || h.endsWith(".lovableproject.com") || h.endsWith("-dev.lovable.app") || h.startsWith("id-preview--") || h.startsWith("preview--");
}

export const BOT_USER_AGENT = /bot|crawl|spider|slurp|headless|lighthouse|pingdom|uptime|monitor|preview|facebookexternalhit|whatsapp|telegram|curl|wget|python|axios|node-fetch|go-http|playwright|puppeteer|phantom(js)?\b/i;
