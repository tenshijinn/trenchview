/** Worth figures are editorial estimates, not separate products or competitor subscription totals. */
export const MEMBERSHIP_MONTHLY_USD = 15;

export type PlanRow = {
  name: string;
  beta?: true;
  /** null = not available on Free. */
  free: string | null;
  member: string;
  /** Estimated standalone monthly worth in USD; 0 = included bonus. */
  worth: number;
  detail: string;
  basis: string;
  source?: string;
  sourceName?: string;
};

export const PLAN_ROWS: PlanRow[] = [
  {
    name: "400M crypto, tokenised stock & commodity pairs",
    free: "Top 3 gainers only",
    member: "All assets + search",
    worth: 15,
    detail:
      "Compare relative strength directly, with indicators, drawing tools and USD Anchor. Members can search and chart every available asset.",
    basis:
      "Estimated charting value. TradingView advertises Essential from $12.95/mo; offers and billing terms vary.",
    source: "https://www.tradingview.com/pricing/",
    sourceName: "TradingView pricing",
  },
  {
    name: "Backtesting, combo ranking & stoploss",
    free: "Included",
    member: "Included",
    worth: 25,
    detail:
      "Test your rotation strategy, compare indicator combinations and review trade-by-trade results.",
    basis:
      "Estimated research value. TrendSpider bundles backtesting with its wider platform; promotional and annual rates vary.",
    source: "https://trendspider.com/pricing/",
    sourceName: "TrendSpider pricing",
  },
  {
    name: "Email, Telegram & webhook signals",
    free: null,
    member: "Included",
    worth: 20,
    detail:
      "Get entry, exit and stoploss signals on your selected timeframe, with a recorded signal history.",
    basis:
      "Estimated signal-workflow value. 3Commas Starter is $20/mo monthly ($15/mo annually), including signal bots and execution.",
    source: "https://3commas.io/pricing",
    sourceName: "3Commas pricing",
  },
  {
    name: "AI agent access & bot-ready data",
    free: null,
    member: "Included",
    worth: 20,
    detail:
      "Let your agent compare tokens, backtest strategies, create alerts and read fired signals through MCP.",
    basis:
      "Estimated integration value. Coinrule Investor is $29.99/mo monthly and includes AI agents and execution. Your AI service is separate.",
    source: "https://cloud.coinrule.com/docs/billing/plans-overview",
    sourceName: "Coinrule plans",
  },
  {
    name: "Solana wallet tracking",
    beta: true,
    free: "Included",
    member: "Included",
    worth: 20,
    detail:
      "See which tracked wallets hold your charted tokens, with ten defaults and your own tracking list. Sign in to save your list. In Tyranno Trenches (Tokens).",
    basis:
      "Estimated in-chart convenience value. Cielo has free tracking; Pro costs $59/mo monthly ($49/mo annually) with much broader limits.",
    source: "https://docs.cielo.finance/wallet-tracking/subscribe",
    sourceName: "Cielo plans",
  },
  {
    name: "Token news on the chart",
    beta: true,
    free: "On available pairs",
    member: "On all available pairs",
    worth: 5,
    detail: "Place related headlines on the timeline next to the price action in Tyranno Trenches.",
    basis:
      "Estimated convenience value, not the cost of a news subscription or the underlying data API. Coverage varies by token.",
  },
  {
    name: "Flexible history & deeper research",
    free: "On available pairs",
    member: "On all available pairs",
    worth: 5,
    detail:
      "Choose your history range; Tyranno Trenches adds Max where the asset feed supports it.",
    basis:
      "Estimated research convenience value. Available history depends on the listing and provider.",
  },
  {
    name: "LP pool-price comparisons",
    free: "First trending pools",
    member: "All pools + search",
    worth: 10,
    detail:
      "Compare genuine on-chain pool prices, backtest them and inspect pool liquidity and volume.",
    basis:
      "Estimated comparison value. Pool-price charts are not LP position returns; fees and impermanent loss are not simulated.",
  },
  {
    name: "Saved-pair watchlist",
    free: null,
    member: "Included",
    worth: 5,
    detail: "Keep your pairs close and reopen them in one tap.",
    basis: "Estimated workflow value.",
  },
  {
    name: "Community feed, calls & chart sharing",
    free: "On available pairs",
    member: "On all available pairs",
    worth: 0,
    detail:
      "Follow calls with recorded entries and share your chart with overlays. Sign in to publish calls.",
    basis: "Included bonus. Community browsing and chart sharing are also available free.",
  },
  {
    name: "DEX swap links & Hyperliquid trade insights",
    free: "On available pairs",
    member: "On all available pairs",
    worth: 0,
    detail:
      "Compare supported swap routes and inspect funding, leverage limits, open interest and volume before opening the venue.",
    basis:
      "Included bonus. DEX and Hyperliquid access is available without a subscription; venue, network and trading fees still apply.",
  },
];

export const TOTAL_ESTIMATED_WORTH_USD = PLAN_ROWS.reduce((sum, row) => sum + row.worth, 0);
