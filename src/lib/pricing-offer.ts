/** Editorial estimates, not separate products or competitor subscription totals. */
export const MEMBERSHIP_MONTHLY_USD = 15;
export const OFFER_FEATURES = [
  {
    name: "400M crypto, tokenised stock & commodity pairs",
    detail: "Compare relative strength directly, with indicators, drawing tools and USD Anchor.",
    worth: 15,
    basis:
      "Estimated charting value. TradingView advertises Essential from $12.95/mo; offers and billing terms vary.",
    source: "https://www.tradingview.com/pricing/",
    sourceName: "TradingView pricing",
  },
  {
    name: "Backtesting, combo ranking & stoploss",
    detail:
      "Test your rotation strategy, compare indicator combinations and review trade-by-trade results.",
    worth: 25,
    basis:
      "Estimated research value. TrendSpider bundles backtesting with its wider platform; promotional and annual rates vary.",
    source: "https://trendspider.com/pricing/",
    sourceName: "TrendSpider pricing",
  },
  {
    name: "Email, Telegram & webhook signals",
    detail:
      "Get entry, exit and stoploss signals on your selected timeframe, with a recorded signal history.",
    worth: 20,
    basis:
      "Estimated signal-workflow value. 3Commas Starter is $20/mo monthly ($15/mo annually), including signal bots and execution.",
    source: "https://3commas.io/pricing",
    sourceName: "3Commas pricing",
  },
  {
    name: "AI agent access & bot-ready data",
    detail:
      "Let your agent compare tokens, backtest strategies, create alerts and read fired signals through MCP.",
    worth: 20,
    basis:
      "Estimated integration value. Coinrule Investor is $29.99/mo monthly and includes AI agents and execution. Your AI service is separate.",
    source: "https://cloud.coinrule.com/docs/billing/plans-overview",
    sourceName: "Coinrule plans",
  },
  {
    name: "Solana wallet tracking · beta",
    detail:
      "See which tracked wallets hold your charted tokens, with ten defaults and your own tracking list.",
    worth: 20,
    basis:
      "Estimated in-chart convenience value. Cielo has free tracking; Pro costs $59/mo monthly ($49/mo annually) with much broader limits.",
    source: "https://docs.cielo.finance/wallet-tracking/subscribe",
    sourceName: "Cielo plans",
  },
  {
    name: "Token news on the chart · beta",
    detail: "Place related headlines on the timeline next to the price action in Tyranno Trenches.",
    worth: 5,
    basis:
      "Estimated convenience value, not the cost of a news subscription or the underlying data API. Coverage varies by token.",
  },
  {
    name: "Flexible history & deeper research",
    detail:
      "Choose your history range; Tyranno Trenches adds Max where the asset feed supports it.",
    worth: 5,
    basis:
      "Estimated research convenience value. Available history depends on the listing and provider.",
  },
  {
    name: "LP pool-price comparisons",
    detail:
      "Compare genuine on-chain pool prices, backtest them and inspect pool liquidity and volume.",
    worth: 10,
    basis:
      "Estimated comparison value. Pool-price charts are not LP position returns; fees and impermanent loss are not simulated.",
  },
  {
    name: "Watchlist, community calls & chart sharing",
    detail:
      "Keep pairs close, follow calls with recorded entries and share your chart with overlays.",
    worth: 5,
    basis:
      "Estimated workflow value. Community browsing and chart sharing are also available free.",
  },
  {
    name: "DEX swap links & Hyperliquid trade insights",
    detail:
      "Compare supported swap routes and inspect funding, leverage limits, open interest and volume before opening the venue.",
    worth: 0,
    basis:
      "Included bonus. DEX and Hyperliquid access is available without a subscription; venue, network and trading fees still apply.",
  },
] as const;
export const TOTAL_ESTIMATED_WORTH_USD = OFFER_FEATURES.reduce(
  (sum, feature) => sum + feature.worth,
  0,
);
export const PLAN_ROWS: Array<[string, string, string]> = [
  ["Indicators, drawings & USD Anchor", "Included", "Included"],
  ["Backtesting, combo ranking & stoploss", "Included", "Included"],
  ["Crypto, tokenised stock & commodity pairs", "Top 3 gainers only", "All available assets"],
  ["Token search", "—", "Included"],
  ["LP pool-price charts & backtests", "First trending pools", "All available pools + search"],
  ["History ranges & Tyranno Trenches Max", "On available pairs", "On all available pairs"],
  ["Email & Telegram signal alerts", "—", "Included"],
  ["Signed webhooks & signal history", "—", "Included"],
  ["AI agents: compare, backtest & alerts", "—", "Included"],
  ["Saved-pair watchlist", "—", "Included"],
  ["Community feed, calls & chart sharing", "Included¹", "Included¹"],
  ["Solana wallet tracking · beta", "Included¹", "Included¹"],
  ["Token timeline news · beta", "On available pairs", "On all available pairs"],
  ["Supported DEX links & Hyperliquid insights", "On available pairs", "On all available pairs"],
];
