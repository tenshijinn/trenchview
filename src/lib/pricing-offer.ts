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
    free: "✅ Top 3 Gainers Only",
    member: "All assets + search",
    worth: 15,
    detail:
      "Compare two assets on one ratio chart. Use indicators, drawing tools and USD Anchor. Members can search all available assets.",
    basis:
      "Value estimate: $15/mo. TradingView Essential starts at $12.95/mo; billing terms vary.",
    source: "https://www.tradingview.com/pricing/",
    sourceName: "TradingView pricing",
  },
  {
    name: "Backtesting, combo ranking & stoploss",
    free: "✅ Top 3 Gainers Only",
    member: "✅ On All Available Pairs",
    worth: 25,
    detail:
      "Test rotation strategies with stoploss. Rank indicator combinations. Review each trade's results.",
    basis:
      "Value estimate: $25/mo. TrendSpider includes backtesting in paid plans; prices vary.",
    source: "https://trendspider.com/pricing/",
    sourceName: "TrendSpider pricing",
  },
  {
    name: "Email, Telegram & webhook signals",
    free: null,
    member: "✅ On All Available Pairs",
    worth: 20,
    detail:
      "Get entry, exit and stoploss signals on your chosen timeframe. Send them to Email, Telegram or a webhook. Review past signals.",
    basis:
      "Value estimate: $20/mo. 3Commas Starter costs $20/mo on monthly billing and also places trades.",
    source: "https://3commas.io/pricing",
    sourceName: "3Commas pricing",
  },
  {
    name: "AI agent access & bot-ready data",
    free: null,
    member: "✅ On All Available Pairs",
    worth: 20,
    detail:
      "Connect your AI agent through MCP. Compare tokens and backtest strategies. Create alerts and read triggered signals.",
    basis:
      "Value estimate: $20/mo. Coinrule Investor costs $29.99/mo on monthly billing and also places trades. Your AI service costs are separate.",
    source: "https://cloud.coinrule.com/docs/billing/plans-overview",
    sourceName: "Coinrule plans",
  },
  {
    name: "Solana wallet tracking",
    beta: true,
    free: "✅ Top 3 Gainers Only",
    member: "✅ On All Available Pairs",
    worth: 20,
    detail:
      "See which wallets hold your charted Solana tokens. Start with ten default wallets or add your own. Sign in to save your list. Available in Tyranno Trenches (Tokens).",
    basis:
      "Value estimate: $20/mo. Cielo offers free tracking; Pro costs $59/mo on monthly billing with higher limits.",
    source: "https://docs.cielo.finance/wallet-tracking/subscribe",
    sourceName: "Cielo plans",
  },
  {
    name: "Token news on the chart",
    beta: true,
    free: "✅ Top 3 Gainers Only",
    member: "✅ On All Available Pairs",
    worth: 5,
    detail: "Read token news beside the candles. Open each headline from the chart timeline. Available in Tyranno Trenches.",
    basis:
      "Value estimate: $5/mo for in-chart news. News coverage varies by token.",
  },
  {
    name: "Flexible history & deeper research",
    free: "✅ Top 3 Gainers Only",
    member: "✅ On All Available Pairs",
    worth: 5,
    detail:
      "Choose how much price history to view. Use Max in Tyranno Trenches when the data feed supports it.",
    basis:
      "Value estimate: $5/mo. History length depends on the asset and data feed.",
  },
  {
    name: "LP pool-price comparisons",
    free: "✅ Top 3 Gainer LPs Only",
    member: "✅ All pools + Search",
    worth: 10,
    detail:
      "Compare on-chain LP pool prices. Backtest your strategy. Check pool liquidity and volume.",
    basis:
      "Value estimate: $10/mo. Charts show pool prices, not LP returns. Fees and impermanent loss are not included in backtests.",
  },
  {
    name: "Saved-pair watchlist",
    free: null,
    member: "✅ On All Available Pairs",
    worth: 5,
    detail: "Save your favourite pairs. Reopen them in one tap.",
    basis: "Value estimate: $5/mo for saved-pair access.",
  },
  {
    name: "Community feed, calls & chart sharing",
    free: "✅ Top 3 Gainers Only",
    member: "✅ On All Available Pairs",
    worth: 0,
    detail:
      "Follow community calls with recorded entry prices. Share charts with overlays. Sign in to publish your own calls.",
    basis: "Included bonus. Free access is limited to the Top 3 gainers.",
  },
  {
    name: "DEX swap links & Hyperliquid trade insights",
    free: "✅ Top 3 Gainers Only",
    member: "✅ On All Available Pairs",
    worth: 0,
    detail:
      "Compare supported DEX swap routes. Check Hyperliquid funding, leverage limits, open interest and volume. Open the trading platform to place your order.",
    basis:
      "Included bonus. Trading platform and network fees still apply. TrenchView does not place trades for you.",
  },
];

export const TOTAL_ESTIMATED_WORTH_USD = PLAN_ROWS.reduce((sum, row) => sum + row.worth, 0);
