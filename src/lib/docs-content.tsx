import type { ReactNode } from "react";
import appFull from "@/assets/docs/app-full-v3.jpg.asset.json";
import appLight from "@/assets/docs/app-light-v2.jpg.asset.json";
import appIndicators from "@/assets/docs/app-indicators-v2.jpg.asset.json";
import pricingShot from "@/assets/docs/pricing.png.asset.json";
import toolbar from "@/assets/docs/toolbar-v3.jpg.asset.json";
import headerControls from "@/assets/docs/header-controls-v2.jpg.asset.json";
import mobileShot from "@/assets/docs/mobile-v2.jpg.asset.json";
import mobileMore from "@/assets/docs/mobile-more-v2.jpg.asset.json";
import drawtools from "@/assets/docs/drawtools-v2.jpg.asset.json";
import cropTokens from "@/assets/docs/crop-tokenpicker-v2.jpg.asset.json";
import cropIndicators from "@/assets/docs/crop-indicators-v2.jpg.asset.json";
import cropTimeframes from "@/assets/docs/crop-timeframes-v2.jpg.asset.json";
import cropConnect from "@/assets/docs/crop-connectai.png.asset.json";
import cropBacktest from "@/assets/docs/crop-backtest-v2.jpg.asset.json";
import shareCallPopup from "@/assets/docs/share-call-popup-v2.jpg.asset.json";
import addExistingPost from "@/assets/docs/add-existing-post-v2.jpg.asset.json";
import communityPanel from "@/assets/docs/community-panel.png.asset.json";
import chartCallPin from "@/assets/docs/chart-call-pin.png.asset.json";
import toolbarTyrano from "@/assets/docs/toolbar-tyrano.jpg.asset.json";
import mobilePair from "@/assets/docs/mobile-pair.jpg.asset.json";
import swapCard from "@/assets/docs/swap-card.jpg.asset.json";
import lpChart from "@/assets/docs/lp-chart.jpg.asset.json";
import lpPicker from "@/assets/docs/lp-picker.jpg.asset.json";
import alertsForm from "@/assets/docs/alerts-new-form.png.asset.json";
import alertsConnectionsPanels from "@/assets/docs/alerts-connections-panels.png.asset.json";
import replayControls from "@/assets/docs/replay-controls.png.asset.json";
import replaySave from "@/assets/docs/replay-save.png.asset.json";
import replayClipFrame from "@/assets/docs/replay-clip-frame.png.asset.json";

export type DocPage = {
  slug: string;
  section: string;
  title: string;
  description: string;
  headings: { id: string; text: string }[];
  body: ReactNode;
};

const H = ({ id, children }: { id: string; children: ReactNode }) => (
  <h2 id={id} className="mt-10 scroll-mt-24 text-xl font-semibold tracking-tight">{children}</h2>
);
const P = ({ children }: { children: ReactNode }) => <p className="mt-4 leading-7 text-muted-foreground">{children}</p>;
const UL = ({ items }: { items: ReactNode[] }) => (
  <ul className="mt-4 list-disc space-y-2 pl-6 leading-7 text-muted-foreground">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
);
const Steps = ({ items }: { items: ReactNode[] }) => (
  <ol className="mt-4 list-decimal space-y-2 pl-6 leading-7 text-muted-foreground">{items.map((x, i) => <li key={i}>{x}</li>)}</ol>
);
const B = ({ children }: { children: ReactNode }) => <strong className="font-semibold text-foreground">{children}</strong>;
const Hint = ({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warn" }) => (
  <div className={`mt-6 rounded-xl border-l-4 bg-muted px-4 py-3 text-sm leading-6 ${tone === "warn" ? "border-down" : "border-primary"}`}>{children}</div>
);
const Shot = ({ src, alt, caption, narrow }: { src: string; alt: string; caption?: string; narrow?: boolean }) => (
  <figure className={`mt-6 ${narrow ? "max-w-sm" : ""}`}>
    <img src={src} alt={alt} loading="lazy" className="w-full rounded-xl border border-border shadow-panel" />
    {caption && <figcaption className="mt-2 text-xs text-muted-foreground">{caption}</figcaption>}
  </figure>
);
const Table = ({ head, rows }: { head: string[]; rows: ReactNode[][] }) => (
  <div className="mt-6 overflow-x-auto rounded-xl border border-border">
    <table className="w-full text-left text-sm">
      <thead className="bg-muted"><tr>{head.map((h) => <th key={h} className="px-4 py-2 font-semibold">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-border">{r.map((c, j) => <td key={j} className="px-4 py-2 align-top text-muted-foreground">{c}</td>)}</tr>)}</tbody>
    </table>
  </div>
);
const Code = ({ children }: { children: string }) => (
  <pre className="mt-4 overflow-x-auto rounded-xl border border-border bg-muted p-4 font-mono text-sm">{children}</pre>
);
const C = ({ children }: { children: ReactNode }) => <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em] text-foreground">{children}</code>;

export const DOCS: DocPage[] = [
  {
    slug: "welcome", section: "Getting started", title: "Welcome to TrenchView",
    description: "What TrenchView is and why charting one token against another beats comparing to USD.",
    headings: [{ id: "what", text: "What is TrenchView?" }, { id: "why", text: "Why ratio charts?" }, { id: "who", text: "Who it's for" }],
    body: <>
      <H id="what">What is TrenchView?</H>
      <P>TrenchView is a relative-strength charting platform for crypto. Instead of pricing a token in dollars, it charts <B>any token priced in any other token</B> — an A/B ratio — so you can see at a glance which of the two is stronger.</P>
      <Shot src={appFull.url} alt="TrenchView chart page" caption="The chart page: the pair, its move over the chart's timeframe and Post Your Call / Pin to Chart sit along the top of the chart." />
      <H id="why">Why ratio charts?</H>
      <P>When everything pumps or dumps together, a USD chart tells you little. The question traders actually ask is <em>"should I hold A or rotate into B?"</em>. A rising A/B line means A is outperforming B; a falling line means B is winning.</P>
      <UL items={["Skip comparing against fiat, stablecoins, ETH or SOL.", "Spot rotations early — when a ratio breaks trend, money is moving.", "Backtest indicator strategies directly on the ratio."]} />
      <H id="who">Who it's for</H>
      <P>Active traders who rotate between tokens, narrative hunters, and anyone holding a bag who wants to know whether a different token would be doing better.</P>
      <Hint>TrenchView is built by Arubaito Labs Ltd, UK.</Hint>
    </>,
  },
  {
    slug: "how-it-works", section: "Getting started", title: "How it works",
    description: "Ratio candles, 24h gainers ranking and cached market data.",
    headings: [{ id: "ratio", text: "Ratio candles" }, { id: "gainers", text: "24h top gainers" }, { id: "data", text: "Market data" }],
    body: <>
      <H id="ratio">Ratio candles</H>
      <P>For every candle, TrenchView divides Token A's price by Token B's price. The result is a candlestick chart of A measured in B. Green candles mean A gained on B during that period.</P>
      <Hint>Example: "$IRYS is down 1.68% vs $ICNT over 1D" means IRYS lost 1.68% of its value <em>measured in ICNT</em>.</Hint>
      <H id="gainers">24h top gainers</H>
      <P>The token lists are ranked by 24-hour % gain, after filtering out stablecoins, wrapped/bridged tokens and very low volume or market cap coins. When you open the chart, the #1 and #2 gainers load automatically so there's always something live to look at.</P>
      <H id="data">Market data</H>
      <P>Token discovery and rankings use <B>CoinGecko</B>, with additional <B>Hyperliquid spot, perpetual and HIP-3</B> markets available in the token pickers. For CoinGecko tokens, prices are checked in this order: <B>Binance → Hyperliquid spot → CoinGecko</B>. Exchange prices must match that exact token’s reference price. Hyperliquid instruments use their own market history: a HIP-3 stock perpetual is never merged with a tokenized stock or another deployer’s product. CoinMarketCap is no longer used.</P>
      <P>The small icons beside the chart tickers show the source of the loaded prices. Icons in search results show where the asset is listed; hover over an icon for its name. History is cached by source and timeframe, and ratio candles only cover dates when both assets have price data. Hyperliquid returns up to 5,000 recent candles; long timeframes depend on the instrument’s launch date.</P>
      <P>In Tyranno Trenches mode, DEX pool figures and pool price history come from CoinGecko's on-chain (GeckoTerminal) data — see <a className="text-primary underline" href="/docs/tyrano-mode">Tyranno Trenches & LP charts</a>.</P>
      <UL items={["Rankings refresh every few minutes.", "Very new tokens may not have enough history for weekly or monthly views — you'll see a \"Not enough price history\" message."]} />
    </>,
  },
  {
    slug: "quick-start", section: "Getting started", title: "Quick start",
    description: "Open your first ratio chart in under a minute.",
    headings: [{ id: "steps", text: "Steps" }, { id: "reading", text: "Reading the chart" }],
    body: <>
      <H id="steps">Steps</H>
      <UL items={[<>Go to <a className="text-primary underline" href="/app">Launch Charts</a>.</>, "The top two 24h gainers load as Token A and Token B.", "Pick a different Token A or B from the toolbar below the chart (on phones, tap Pair).", "Change the timeframe (1D by default).", "Add indicators or run a backtest."]} />
      <P>The whole chart page fits your screen — there is nothing to scroll. Panels such as the backtest open over the bottom and the chart makes room for them.</P>
      <P>The top right holds the <B>Tyranno Trenches</B> (dinosaur) switch and, once you are signed in, <B>Connect AI</B>. Theme and chart colours live there too: the <B>moon</B> button switches dark/light and the <B>chart</B> button cycles candle colours. When signed in, both sit at the top of your account menu.</P>
      <Shot narrow src={headerControls.url} alt="Top right controls" caption="Signed out: Tyranno Trenches, the moon (theme) and chart (colours) buttons, and Sign in. Connect AI appears after you sign in." />
      <Shot src={toolbar.url} alt="Chart toolbar" caption="The toolbar: Token A, switch assets, Token B, timeframe, Reset, Backtest, Indicators and Add alert." />
      <H id="reading">Reading the chart</H>
      <P>The line next to the pair name tells you in plain words who's winning over the timeframe you have selected — for example <C>$SOL is up 0.37% vs $BTC over 1D</C>. On phones it is shortened to <C>▲ 0.37% vs $BTC</C> beside the large ratio. Up = Token A is stronger. Down = Token B is stronger.</P>
    </>,
  },
  {
    slug: "tokens-and-timeframes", section: "Using the chart", title: "Tokens & timeframes",
    description: "Picking tokens, switching the pair, timeframes and Reset.",
    headings: [{ id: "pick", text: "Picking tokens" }, { id: "swap", text: "Switching the pair" }, { id: "tf", text: "Timeframes" }, { id: "zoom", text: "Zoom & reset" }],
    body: <>
      <H id="pick">Picking tokens</H>
      <P>Click Token A or Token B to open the list. Top 24h gainers appear first; type to search any token by name or ticker. Each row shows the token's <B>USD price</B>, <B>24h change</B> and <B>market cap</B> (on phones the rows are more compact). Stablecoins and bridged tokens are hidden by default.</P>
      <Shot narrow src={cropTokens.url} alt="Token picker" caption="Token list ranked by 24h gain, with price, 24h change and market cap. Free users can pick from the top 3." />
      <P>If a price provider removes a listing you have saved, the chart offers its replacement listing with one tap. A replacement is only offered when its price history matches the old listing — never just because the ticker is the same — and nothing changes until you confirm.</P>
      <H id="swap">Switching the pair</H>
      <P>The button with two opposite arrows, between Token A and Token B, switches the two assets, so you see B priced in A instead. To trade the pair, see <a className="text-primary underline" href="/docs/swap">Swap from the chart</a>.</P>
      <H id="tf">Timeframes</H>
      <P>Choose from 5m, 15m, 1H, 4H, 12H, 1D, 1W and 1M.</P>
      <P>The row at the top of the timeframe menu sets <B>how far back</B> the chart and its backtest go: <B>Auto</B> (the standard history for that timeframe), 1M, 3M, 6M, 1Y or 2Y. Ranges a candle size cannot cover are greyed out — for example 1H candles go back one month, 4H and 12H three months, and 5m and 15m always show the last day. With <a className="text-primary underline" href="/docs/tyrano-mode">Tyranno Trenches</a> switched on, <B>5Y</B> and <B>All</B> are added for 1D, 1W and 1M candles.</P>
      <Shot narrow src={cropTimeframes.url} alt="Timeframe menu" />
      <H id="zoom">Zoom & reset</H>
      <P>Scroll to zoom and drag to move around. If you get lost, press <B>Reset</B> (magnifying glass) to jump back to a normal view.</P>
      <P>5-minute charts show about 3.5 days for coins on Binance, and 24 hours for coins that aren't.</P>
    </>,
  },
  {
    slug: "indicators", section: "Using the chart", title: "Indicators",
    description: "Stack overlays and panes on any ratio chart.",
    headings: [{ id: "add", text: "Adding indicators" }, { id: "list", text: "Available indicators" }, { id: "usd-anchor", text: "USD Anchor" }],
    body: <>
      <H id="add">Adding indicators</H>
      <P>Open <B>Indicators</B> and tick as many as you like. Overlays draw on top of the candles; panes appear underneath the chart.</P>
      <Shot narrow src={cropIndicators.url} alt="Indicators menu" />
      <Shot src={appIndicators.url} alt="Chart with EMA" caption="EMA 21 / 55 stacked on the ratio chart." />
      <H id="list">Available indicators</H>
      <Table head={["Indicator", "Type", "What it shows"]} rows={[
        ["EMA (21 / 55)", "Overlay", "Fast and slow trend lines. Fast above slow = uptrend."],
        ["SMA (200)", "Overlay", "Long-term trend baseline."],
        ["Bollinger Bands", "Overlay", "Volatility bands around a moving average."],
        ["Supertrend", "Overlay", "One line coloured by trend, with a faint background and Bullish/Bearish labels at each flip."],
        ["USD Anchor", "Overlay", "Combined 50/50 dollar performance of both tokens, with USD-aware candle colours."],
        ["VWAP Bands", "Overlay", "Volume-weighted average price with upper and lower bands."],
        ["Support & Resistance", "Overlay", "Key price levels found automatically."],
        ["Auto Fibonacci", "Overlay", "Fibonacci levels from the latest swing."],
        ["RSI (14)", "Pane", "Momentum: above 70 overbought, below 30 oversold."],
        ["MACD (12, 26, 9)", "Pane", "Momentum and trend crossovers."],
        ["ADX / DI (14)", "Pane", "Trend strength and direction."],
      ]} />
      <H id="usd-anchor">USD Anchor</H>
      <P>Enable <B>USD Anchor</B> in Indicators. The line tracks a basket initially split equally between Token A and Token B in USD, using the same underlying quotes and dates as the ratio candles. It starts at the first shared candle close: anchor = starting ratio × ((A USD / starting A USD + B USD / starting B USD) / 2).</P>
      <P><B>Green</B> means the ratio has risen since that starting close and neither token has lost dollar value. <B>Red</B> means that condition is not met; it does not necessarily mean both tokens are falling. These colours override the selected candle palette while USD Anchor is enabled. The status shows each token's USD return, the combined basket return and whether both are gaining, losing or mixed.</P>
      <P>If BTC loses 5% and ETH loses 15%, BTC/ETH rises about 11.76% but the basket loses 10%: USD Anchor keeps the candles red. If BTC gains 15% and ETH gains 5%, the basket gains 10% and the ratio rises about 9.52%: the candles turn green, even if the ratio is below the anchor line. A ratio/anchor crossover alone cannot prove dollar profit.</P>
      <P>The basket holds fixed starting quantities; it is not continuously rebalanced. Changing the timeframe or available history resets the starting point; zooming does not. Returns are historical comparisons, not your personal trade PnL, and exclude fees. In a backtest, USD Anchor is also a rule: the strategy only holds Token A while the candle is green.</P>
    </>,
  },
  {
    slug: "drawing-and-colours", section: "Using the chart", title: "Drawing & colours",
    description: "Drawing tools, chart colour palettes and dark/light mode.",
    headings: [{ id: "draw", text: "Drawing tools" }, { id: "colours", text: "Chart colours" }, { id: "theme", text: "Dark & light mode" }],
    body: <>
      <H id="draw">Drawing tools</H>
      <P>The left rail starts with the <B>cursor</B> (the mouse arrow) for moving around and selecting drawings, followed by trend lines, horizontal lines, boxes, a measuring ruler, text and emoji notes. Below them: undo, clear all drawings and fit chart. On phones the same tools open from the <B>Draw</B> button under the chart.</P>
      <Shot narrow src={drawtools.url} alt="Drawing tools" />
      <H id="colours">Chart colours</H>
      <P>Press the <B>chart</B> button at the top right (inside the account menu when signed in). Each press switches to the next palette: Classic, Trench, Ocean, Mono, Solar. Your choice is remembered.</P>
      <Shot narrow src={headerControls.url} alt="Theme and colour buttons" caption="The moon and chart buttons." />
      <H id="theme">Dark & light mode</H>
      <P>Use the <B>moon</B> button at the top right (inside the account menu when signed in) to switch. The same setting applies across the chart page and these docs.</P>
      <Shot src={appLight.url} alt="Light mode" caption="The chart page in light mode." />
    </>,
  },
  {
    slug: "swap", section: "Using the chart", title: "Swap from the chart",
    description: "Drag-N-Swap: start a swap of the pair you are charting, with live quotes from each route.",
    headings: [{ id: "when", text: "When Swap appears" }, { id: "card", text: "The swap card" }, { id: "routes", text: "Routes" }, { id: "wallet", text: "Your wallet" }],
    body: <>
      <H id="when">When Swap appears</H>
      <P>A <B>Swap</B> button appears inside the chart when both tokens are verified Solana tokens — for example SOL and JUP. For any other pair the button is hidden.</P>
      <H id="card">The swap card</H>
      <P>Press <B>Swap</B> to open the card. Enter an amount under <B>You Pay</B>; <B>You Receive</B> shows a live estimate. Then either drag one coin onto the other (<B>Drag-N-Swap</B>) or switch to <B>Standard</B> and press <B>Start Swap</B>. Close the card with the ✕.</P>
      <Shot src={swapCard.url} alt="Swap card on the chart" caption="The swap card: You Pay, You Receive, Swap via and Drag-N-Swap." />
      <H id="routes">Routes</H>
      <P>Under <B>Swap via</B> you can choose where the swap happens. Each estimate is that route's own live quote for the exact pair, not a number worked out from the chart.</P>
      <Table head={["Route", "What happens"]} rows={[
        ["Blink", "Opens the prepared swap for this pair and amount outside TrenchView. You review and approve it in your wallet."],
        ["Jupiter", "Opens Jupiter with the pair selected. You connect your wallet there, enter the amount and confirm."],
        ["Raydium", "Opens Raydium with the pair selected. You connect your wallet there, enter the amount and confirm."],
      ]} />
      <P>Left on <B>Auto · best rate</B>, the route with the highest estimate is picked for you. Tap a route to choose it yourself.</P>
      <H id="wallet">Your wallet</H>
      <Hint>TrenchView never connects to your wallet and never asks you to sign anything. Every swap is finished outside TrenchView, in your own wallet or on the DEX.</Hint>
      <P>An estimate is not a guaranteed fill — the final amount is whatever your wallet or the DEX shows when you approve.</P>
    </>,
  },
  {
    slug: "tyrano-mode", section: "Using the chart", title: "Tyranno Trenches & LP charts",
    description: "Switch on Tyranno Trenches mode to chart one DEX liquidity pool against another.",
    headings: [{ id: "on", text: "Turning it on" }, { id: "pools", text: "Picking pools" }, { id: "chart", text: "The LP chart" }, { id: "figures", text: "Pool figures" }, { id: "limits", text: "What it is not" }],
    body: <>
      <H id="on">Turning it on</H>
      <P>Press the <B>dinosaur</B> button at the top of the chart page (labelled Tyranno Trenches on wide screens). A <B>Tokens | LPs</B> switch appears beside the token pickers — on phones it sits at the top of the Pair card. <B>Tokens</B> works exactly as before; <B>LPs</B> swaps the two pickers for LP A and LP B. Your choice is remembered.</P>
      <Shot src={toolbarTyrano.url} alt="Toolbar in Tyranno Trenches mode" caption="Tyranno Trenches on: the Tokens | LPs switch sits before the pickers." />
      <H id="pools">Picking pools</H>
      <P>Open <B>LP A</B> or <B>LP B</B> to see live DEX pools from all networks. Each row shows the pool, its DEX and network, 24h volume, fee APR and TVL.</P>
      <Shot narrow src={lpPicker.url} alt="Pool picker" caption="Pools ordered by Trending, with Volume, TVL and Fee APR orders one tap away." />
      <UL items={[
        <>Order the list by <B>Trending</B>, <B>Volume</B>, <B>TVL</B> or <B>Fee APR</B>.</>,
        "Members can search by pair, token or pool address.",
        "Free users can chart the top 3 trending pools.",
      ]} />
      <H id="chart">The LP chart</H>
      <P>The chart shows <B>pool A's price divided by pool B's price</B>, labelled <C>Pool price ratio</C>. Timeframes, indicators, drawing tools and backtesting all work on it the same way they do for tokens.</P>
      <Shot src={lpChart.url} alt="LP chart" caption="Two pools charted against each other, with their figures above the chart." />
      <H id="figures">Pool figures</H>
      <P>A strip above the chart lists four figures for each pool. Hover over one for how it is worked out.</P>
      <Table head={["Figure", "What it shows"]} rows={[
        ["Vol / TVL", "24h trading volume divided by the pool's size. Higher means the pool's liquidity is being used more."],
        ["Fee APR", "24h volume × the pool's fee × 365 ÷ TVL. It changes daily with volume, and shows — when the DEX does not publish the pool's fee rate."],
        ["Volatility", "The typical daily move of the pool's own price."],
        ["Range", "Where the latest price sits between the pool's recent low (0%) and high (100%)."],
      ]} />
      <H id="limits">What it is not</H>
      <Hint tone="warn">LP charts show pool price only. They are not the return of an LP position: fees earned and impermanent loss are not included, and fee APR is a snapshot, not a promise. Backtests on LP charts test the pool price ratio, not a liquidity position.</Hint>
    </>,
  },
  {
    slug: "watchlist", section: "Using the chart", title: "Watchlist",
    description: "Save pairs and check how they moved — members only.",
    headings: [{ id: "save", text: "Saving pairs" }, { id: "dock", text: "The watchlist panel" }],
    body: <>
      <H id="save">Saving pairs</H>
      <P>Click the ☆ star next to the pair name to save it. Members can save up to <B>50 pairs</B>.</P>
      <H id="dock">The watchlist panel</H>
      <P>Open the Watchlist tab on the right edge of the chart (on phones: <B>More → Watchlist</B>). The tab you're on shows in purple; close the panel with the <B>✕</B>. Each row shows the pair and its 24h change; click a row to load it, or remove it with the delete button. The same panel has a <B>Community</B> tab — see <a className="text-primary underline" href="/docs/community-calls">Community calls</a>.</P>
      <Hint>The watchlist is a member feature.</Hint>
    </>,
  },
  {
    slug: "community-calls", section: "Community", title: "Community calls",
    description: "Post a call on X, pin it to the exact candle and watch how it played out.",
    headings: [{ id: "post", text: "Post your call" }, { id: "existing", text: "Add an existing post" }, { id: "pins", text: "Pins on the chart" }, { id: "feed", text: "The Community panel" }, { id: "rules", text: "How posts are matched" }],
    body: <>
      <H id="post">Post your call</H>
      <P>Press <B>𝕏 Post Your Call</B> at the top right of the chart (on phones: <B>More → Post your call</B>). The window opens like X's own composer with your text already written — <C>Watching $IRYS vs $ICNT on TrenchView.</C> — plus the chart link and a snapshot of the chart itself.</P>
      <Shot src={shareCallPopup.url} alt="Post Your Call window" caption="The Post Now tab: your text, the chart image and the Post Your Call button." />
      <UL items={[
        "Edit the text if you like — the small circle shows how close you are to 280 characters.",
        "The icons under the chart attach, copy, download or refresh the chart image.",
        <>Press <B>Post Your Call</B>: X opens with your text filled in and the chart image copied, so you paste it in (Cmd/Ctrl+V) and post.</>,
      ]} />
      <Hint>Nothing is posted for you — you finish the post on X, so it always comes from your own account.</Hint>
      <H id="existing">Add an existing post</H>
      <P>Already posted? Press <B>𝕏 Pin to Chart</B> beside Post Your Call (or switch to the <B>Add an existing post</B> tab), paste the link to the published post and press <B>Add Post to Chart</B>. TrenchView checks the post and pins it to the candle for the moment it went live.</P>
      <Shot src={addExistingPost.url} alt="Add an existing post" caption="Paste the post URL and press Add Post to Chart." />
      <P>Sign in with a membership to add a public post. You don't need to connect your X account or buy X API credits: TrenchView verifies the public embed and reads the publication time from the post ID. Private, deleted or non-embeddable posts can't be verified.</P>
      <H id="pins">Pins on the chart</H>
      <P>Every post gets a small 𝕏 badge on the candle it was posted at, showing the % move since the call. Click the badge to open the post: who said it, the exact time, the words used and the move since.</P>
      <Shot src={chartCallPin.url} alt="Pinned post on the chart" caption="An expanded call: the post text and +4.99% since it was made." />
      <P>The number tracks the pair on screen — Token A against Token B. Up is green, down is red. It's a record of the call, not a realised trade.</P>
      <H id="feed">The Community panel</H>
      <P>Open the <B>Community</B> tab on the right edge of the chart, next to Watchlist (on phones: <B>More → Community</B>). It lists every call members have added, across all pairs, newest first. Click any post to load that chart with the call in place.</P>
      <Shot narrow src={communityPanel.url} alt="Community panel" caption="The Community tab: every call, its pair and the move since." />
      <UL items={[
        <><B>Show community</B> — on: everyone's pins appear on your chart; off: only your own.</>,
        <><B>Follow calls</B> — keep a note of authors whose calls you want to track.</>,
        "The open icon jumps to that chart; the bin removes a post you added.",
        <><B>Load older posts</B> brings in more history.</>,
      ]} />
      <H id="rules">How posts are matched</H>
      <UL items={[
        "Any public post can be pinned to the chart you have open — it is up to the author to mention the right tokens.",
        <>Tokens stay exact, so wrapped or synthetic versions are separate charts: <C>$rTSLA</C> is not <C>$TSLA</C>.</>,
        "The pin lands on the candle covering the post's publish time on your current timeframe.",
        "Only the person who added a post can remove it.",
      ]} />
      <Hint tone="warn">Community calls are a member feature. Free users can browse the chart but can't add posts.</Hint>
    </>,
  },
  {
    slug: "mobile", section: "Using the chart", title: "On your phone",
    description: "Where everything lives on the phone layout.",
    headings: [{ id: "layout", text: "Layout" }, { id: "dock", text: "The five buttons" }, { id: "more", text: "The More menu" }],
    body: <>
      <H id="layout">Layout</H>
      <P>The logo, the dinosaur (Tyranno Trenches) switch and your menu share the top line. Inside the chart, the first line shows the pair with the watchlist star and a timeframe badge; the second shows the large ratio with <C>▲ / ▼ x% vs Token B</C>. The chart fills the rest of the screen — the page never scrolls.</P>
      <Shot narrow src={mobileShot.url} alt="Phone layout" caption="The chart on a phone, with the five buttons along the bottom." />
      <H id="dock">The five buttons</H>
      <P>Everything else sits in five buttons under the chart. Tap one and a card slides up just above it; tap it again to close.</P>
      <Table head={["Button", "What it opens"]} rows={[
        ["Pair", "Token A, the switch-assets button and Token B. In Tyranno Trenches mode a Tokens | LPs switch sits at the top."],
        ["Timeframe", "5m to 1M. The button itself shows the current timeframe."],
        ["Indicators", "The indicator list. A small badge counts how many are on."],
        ["Draw", "Cursor, trend line, horizontal line, rectangle, measure, text, sticker, undo, clear all and fit chart."],
        ["More", "Sharing, backtest, alerts, watchlist and community — see below."],
      ]} />
      <Shot narrow src={mobilePair.url} alt="Pair card on a phone" caption="The Pair card in Tyranno Trenches mode, with the Tokens | LPs switch." />
      <H id="more">The More menu</H>
      <P>Tap <B>More</B> for <B>Post your call</B>, <B>Pin to chart</B>, <B>Backtest</B>, <B>Add alert</B>, <B>Watchlist</B>, <B>Community</B> and <B>Reset zoom</B>. <B>Connect AI</B> appears here once you are signed in.</P>
      <Shot narrow src={mobileMore.url} alt="More menu" caption="The More menu open." />
    </>,
  },
  {
    slug: "backtesting", section: "Strategies", title: "Backtesting",
    description: "Test indicator combos, replay candles with live strategy PnL, and save branded video or GIF clips.",
    headings: [{ id: "run", text: "Running a backtest" }, { id: "rules", text: "Strategy rules" }, { id: "results", text: "Reading results" }, { id: "rank", text: "Rank Combos" }, { id: "replay", text: "Candle replay & clips" }],
    body: <>
      <H id="run">Running a backtest</H>
      <P>Tick at least one signal indicator, then press <B>Backtest</B>. Results slide up from the bottom of the screen, and buy/sell markers appear on the chart. Use the down arrow at the top of the results to tuck them away, and the up arrow to bring them back.</P>
      <Shot src={cropBacktest.url} alt="Backtest results" caption="Results tab: strategy return vs buy & hold, win rate, trades, drawdown and equity curve." />
      <H id="rules">Strategy rules</H>
      <P>All strategies are long-only (you either hold Token A or stay in Token B). Entries and exits happen at the next candle's open. When you tick several indicators, all of them must agree to be in a trade.</P>
      <Table head={["Indicator", "Buy when", "Sell when"]} rows={[
        ["EMA 21/55", "EMA 21 is above EMA 55", "EMA 21 drops below EMA 55"],
        ["SMA 200", "Price above SMA 200", "Price below SMA 200"],
        ["Bollinger", "Price reclaims the lower band", "Price reaches the middle line"],
        ["Supertrend", "Trend turns bullish", "Trend turns bearish"],
        ["USD Anchor", "Candle turns green: ratio up and neither token down in USD", "Candle turns red"],
        ["VWAP", "Price dips below the lower band, then closes back above it", "Price reaches the middle VWAP line"],
        ["RSI", "Momentum signal turns up", "Momentum signal turns down"],
        ["MACD", "MACD crosses above signal", "MACD crosses below signal"],
        ["ADX", "Strong trend with +DI above -DI", "Trend weakens or flips"],
      ]} />
      <Hint>Drawing aids (Support & Resistance, Fibonacci) are for reading the chart and aren't used in backtests.</Hint>
      <H id="results">Reading results</H>
      <UL items={["Strategy return vs Buy & hold — did the strategy beat simply holding?", "USD return — the dollar result of holding Token A during each trade (dollars between trades), from candle-close USD prices. It can be negative while the ratio return is positive.", "50/50 USD hold — what the USD Anchor basket did over the same candles.", "Win rate, number of trades, average trade.", "Max drawdown — the worst drop from a peak.", "Time in market — how often you were in a trade.", "The Trades tab lists every trade with entry, exit, ratio result, USD result and reason."]} />
      <H id="rank">Rank Combos</H>
      <P>Rank Combos tests every combination of your ticked indicators and sorts them by result, so you can find the strongest mix quickly.</P>
      <H id="replay">Candle replay & clips</H>
      <P>While Backtest is on, the strategy return also shows as <B>PnL</B> in the bottom-right corner of the chart. Press <B>Replay</B> (under <B>More</B> on a phone) to watch it build candle by candle: click the candle to start from, or drag the slider, and everything after that candle is hidden. Indicators, buy/sell markers and the PnL then use only the candles on screen.</P>
      <Steps items={[
        <>Choose your pair, timeframe and signal indicators. Turn on <B>Backtest</B> if you want the strategy PnL on the chart.</>,
        <>Press <B>Replay</B>, then click a starting candle on the chart. You can also move the replay-position slider.</>,
        <>Step forward or backward one candle, or press Play and choose a speed. The date and strategy PnL change as candles are revealed.</>,
        <>Pause at the candle where you want your saved clip to begin, then choose <B>Save clip</B> → <B>Video (MP4)</B> or <B>GIF</B>.</>,
      ]} />
      <figure className="mt-6">
        <img src={replayControls.url} alt="Candle replay controls with step buttons, playback speeds, position slider and Save clip" width={1244} height={55} loading="lazy" className="w-full rounded-xl border border-border shadow-panel" />
        <figcaption className="mt-2 text-xs text-muted-foreground">Pick a start, step through candles, play at 1×–10×, or save the remaining replay.</figcaption>
      </figure>
      <UL items={["Play / pause, or step one candle back or forward.", "Speed: 1×, 2×, 5× or 10×.", "The pointer button lets you pick a new starting candle on the chart.", "The X ends the replay and brings the full chart back."]} />
      <P>Starting replay tucks the backtest results card away to give the chart more room; its arrow brings it back. The PnL badge shows <B>strategy return</B>, not USD return, and needs a signal indicator selected. It hides if the chart area becomes too short.</P>
      <P><B>Save clip</B> records the replay from the candle on screen to the latest one, as a <B>Video (MP4)</B> or a <B>GIF</B>, with the pair, timeframe, date and PnL in the picture. Clips are made to fit X's upload limits: videos stay well under 2 minutes 20 seconds and 512 MB, and GIFs under 15 MB. X's phone apps accept GIFs only up to 5 MB, so choose the video when posting from a phone.</P>
      <figure className="mt-6 max-w-sm">
        <img src={replaySave.url} alt="Save clip menu offering Video (MP4) and GIF" width={256} height={122} loading="lazy" className="w-full rounded-xl border border-border shadow-panel" />
        <figcaption className="mt-2 text-xs text-muted-foreground">MP4 is the recommended format for X; GIF loops automatically.</figcaption>
      </figure>
      <P>Every saved clip has the greyscale <B>TrenchView logo behind the candles</B> and <B>trenchview.app</B> in the header. This stays the same in normal mode and Tyranno Trenches mode: the exported watermark is always TrenchView, never the Tyranno icon.</P>
      <figure className="mt-6 max-w-md">
        <img src={replayClipFrame.url} alt="Saved SOL/BONK replay video frame with TrenchView watermark behind candles and strategy PnL at bottom right" width={890} height={1200} loading="lazy" className="w-full rounded-xl border border-border shadow-panel" />
        <figcaption className="mt-2 text-xs text-muted-foreground">A frame from a real saved replay: EMA signals, candle-by-candle strategy PnL, and the TrenchView watermark. This is an example, not a promised return.</figcaption>
      </figure>
      <Hint tone="warn">Past results don't guarantee future returns. Backtests are for research, not financial advice.</Hint>
    </>,
  },
  {
    slug: "stop-loss-take-profit", section: "Strategies", title: "Trailing Stop",
    description: "Add a Tight, Basic or Risky trailing stop to any backtest or signal alert.",
    headings: [{ id: "what", text: "What it does" }, { id: "how", text: "How it's calculated" }],
    body: <>
      <H id="what">What it does</H>
      <P>In the backtest panel, set <B>Trailing Stop</B> to <B>Tight</B>, <B>Basic</B> or <B>Risky</B>. It closes a trade early, before the indicator's own exit signal, and follows the trade up so gains are protected as the pair rises. The same three levels are available when you create a signal alert, and to AI agents through the backtest and alert tools.</P>
      <H id="how">How it's calculated</H>
      <UL items={["It uses ATR — the average size of a candle's move over the last 14 candles.", "Tight keeps the stop 1× ATR away, Basic 2× ATR and Risky 4× ATR. A tighter stop exits sooner and is hit more often; a wider one rides out bigger dips but gives back more when it is hit.", "The stop starts that distance below your entry.", "After each candle closes, the stop moves up to the same distance below that close if that is higher. It never moves down.", "If price falls to the stop, the trade closes there and waits for a fresh signal.", "The stop is drawn on the chart as a faint dashed red line that steps up through each trade.", "Trades show the exit reason, and results show how often the stop was hit."]} />
    </>,
  },
  {
    slug: "alerts", section: "Alerts", title: "Signal alerts",
    description: "Get email, Telegram or webhook alerts when a signal fires on a pair.",
    headings: [{ id: "create", text: "Creating an alert" }, { id: "connections", text: "Connections & alert history" }, { id: "runners", text: "Trending runner" }, { id: "hermes", text: "Hermes rotation instructions" }, { id: "delivery", text: "Delivery" }, { id: "webhook", text: "Webhook for agents and bots" }, { id: "telegram", text: "Telegram bot" }],
    body: <>
      <H id="create">Creating an alert</H>
      <P>Members can open <B>Alerts</B> from the account menu. The <B>New alert</B> card guides you through the alert type, assets, conditions, timeframe and delivery, with a summary of your choices before you save.</P>
      <figure className="mt-6">
        <img src={alertsForm.url} alt="New alert form with searchable BTC and ETH asset cards, EMA indicator chip, Basic trailing stop, 4H timeframe and delivery buttons" width={760} height={1280} loading="lazy" className="w-full rounded-xl border border-border shadow-panel" />
        <figcaption className="mt-2 text-xs text-muted-foreground">The redesigned Alerts form. Example choices only — no notification or trade is sent by viewing this guide.</figcaption>
      </figure>
      <Steps items={[
        <><B>Alert type:</B> choose Indicator signals for a fixed pair, Trending runner for direct runner-to-runner rotations, or Ratio moves by a set % for a price-move notification.</>,
        <><B>Assets:</B> search by ticker, name or exact asset ID in the Asset A and Asset B cards, then select a token button. The centre arrow swaps the pair. Trending runner shows only Starting holding — the token you actually own initially, not a permanent destination.</>,
        <><B>Trigger:</B> open Search indicators and browse Trend, Volatility &amp; volume, or Momentum. Select up to five; remove a selected chip with its × button. A buy or rotation requires all chosen indicators to agree. Ratio moves instead shows Move of at least (%).</>,
        <><B>Trailing stop message:</B> choose Off, Tight (1× ATR), Basic (2× ATR) or Risky (4× ATR). This is available for Indicator signals and Trending runner.</>,
        <><B>Check on:</B> choose a chart timeframe from 5m to 1M. This sets the candle used for your conditions, not how often the checker runs.</>,
        <><B>Delivery:</B> toggle Telegram, Email or Webhook. Email can use your sign-in address or an optional different address. Save a webhook in the Connections card below before enabling that channel. Read the summary, use Send test notification to check delivery, then Create alert.</>,
      ]} />
      <H id="connections">Connections & alert history</H>
      <P>The <B>Connections</B> card keeps delivery setup in one place. Choose a tab to manage that channel:</P>
      <UL items={[
        <><B>Telegram:</B> link or unlink the bot, get a new linking code, and check whether Telegram is muted.</>,
        <><B>Webhook:</B> save or remove your agent’s address and optional signing secret, and send a webhook test.</>,
        <><B>Email:</B> optionally enter a different address for the new alert and its test notification. Leave it blank to use your sign-in email. This does not change alerts you have already saved.</>,
      ]} />
      <P><B>Your alerts</B> and <B>Recent notifications</B> start collapsed so the page stays compact. The latest alert and latest delivery attempt remain visible. Select either card’s heading or arrow to expand its full list, then select it again to collapse it. The numbers beside the headings show how many items are available.</P>
      <P>Trending runner titles show the current tracked holding after your agent confirms a completed rotation.</P>
      <Shot src={alertsConnectionsPanels.url} alt="Connections card on its Email tab above collapsed Your alerts and Recent notifications cards, each showing its latest item" caption="Connections keeps all three delivery channels together. Your alerts and Recent notifications keep their latest item visible while collapsed." />
      <H id="runners">Trending runner</H>
      <P>Choose <B>Trending runner</B> as the alert type. Set <B>Starting holding</B> to the token you actually own, choose a timeframe, up to five indicators and your trailing-stop level, then enable <B>Webhook</B> for your agent. Existing Indicator signals and Ratio moves alerts are unchanged.</P>
      <P>TrenchView checks the same Top 24h Gainers board as the chart, using positive USD gains, at least $500,000 daily volume and $5 million market cap within the fetched CoinGecko catalog. A new leader is only a candidate: it must also be rising against your current holding on the latest closed A/B candle, and every chosen indicator must agree. Rank alone does not trigger a swap or guarantee future gains.</P>
      <P>When the leader changes, the alert sends a direct runner-to-runner rotation. If your current runner is still the leader, keep holding it unless its indicator ends or its trailing stop hits; then the highest-ranked other positive gainer is considered. Stops are tracked against the previous holding, from the confirmed entry candle, and ratchet upwards. The replacement still has to pass the A/B checks. If no replacement qualifies, you keep the current holding — there is no automatic USDC exit, and the stop does not guarantee a sale at its price.</P>
      <P>The leaderboard ranks rolling 24-hour gains, not five-minute gains. The checker runs every five minutes and refreshes rankings when their saved copy is more than five minutes old. Your chosen timeframe controls the closed ratio candle used to confirm a rotation; it does not change the leaderboard's 24-hour ranking.</P>
      <P>Checks use closed candles and need at least 55 overlapping candles (200 with SMA 200). Stale rankings, stale candles, missing history or unverified token addresses cannot produce a rotation. TrenchView proposes a swap; it does not place it. After your agent reports final successful execution, the next runner becomes the tracked holding shown in the alert title. Until then, one rotation stays pending. Channels that accepted it are not notified again; only unsuccessful channels are retried with the same signal ID. Delivery is not swap confirmation.</P>
      <H id="hermes">Hermes rotation instructions</H>
      <P>Give your agent these instructions along with your existing webhook setup and personal TrenchView API key. The trading tools and wallet must already be configured in the agent; TrenchView supplies no wallet access.</P>
      <UL items={[
        "Use https://trenchview.app/mcp with my personal API key. Preserve existing fixed-pair BUY/SELL handling. For kind trending_runner, signal rotate and action ROTATE: trade.sell is the current holding (token B), trade.buy is the next runner (token A). Never add an automatic USDC fallback.",
        "Verify the webhook signature on the exact body. Ignore test:true. Persist signal IDs and execution results so webhook retries or a process restart never repeat a swap.",
        "Successful delivery is not repeated just because acknowledgement is pending. Still deduplicate by webhook id: an uncertain delivery or failed receipt save can cause a retry. Always acknowledge settled execution or definite rejection; otherwise the alert cannot prepare another rotation. The payload timeframe is the confirmation candle, while leader_change_24h_pct is a rolling 24-hour gain.",
        "Before trading, call get_runner_status with alert_id. Execute only if status.pending.id matches the webhook id and status.current_id matches trade.sell.id. Reconcile this with my real wallet balances and any in-flight trade. Do not trade from signal history alone.",
        "Reject an unexecuted expired signal using rotation.expires_at. Require trade.executable, trade.addresses_resolved and exact chain/contract matches. Recheck a live quote, liquidity, fees, slippage, balance and gas using my approved trading limits. BRIDGE_AND_SWAP is a routing requirement, not proof NEAR Intents or another provider supports these tokens.",
        "Use my configured swap or bridge tools to sell trade.sell and buy trade.buy. Use exact IDs and contracts, never ticker guesses. Do not trade if there is no supported route or if the actual holding differs.",
        "After final successful settlement, call acknowledge_runner_signal with alert_id, signal_id (the webhook id), outcome executed and the final transaction or settlement reference. This is agent-reported execution, not independent on-chain verification by TrenchView.",
        "If definitely no trade occurred, call acknowledge_runner_signal with outcome rejected. If a transaction may have happened, do not reject or retry: reconcile it first. After a restart, reconcile durable execution records before any new trade.",
        "Send me a Telegram report of the sold runner, bought runner, actual amounts, fees, slippage and transaction reference; or the reason the rotation was skipped. Never treat a leading rank as a promise the price will keep rising."
      ]} />
      <H id="delivery">Delivery</H>
      <UL items={["Signals are checked every five minutes on every timeframe, from 5 minutes to 1 month.", "You get one message when a signal starts and one when it ends — no repeats.", "With a trailing stop level chosen, you get an exit message when the stop is hit, and the next buy message only after the signal resets.", "Email goes to your account email, or a different address if you enter one.", "Alerts pause automatically if your membership ends."]} />
      <H id="webhook">Webhook for agents and bots</H>
      <P>A webhook lets TrenchView wake your AI agent or trading bot the moment an alert fires, instead of the agent checking over and over. On the <B>Alerts</B> page, open <B>Connections → Webhook</B>, paste the address your agent gave you, add its signing secret if it has one, press <B>Send test</B>, then enable <B>Webhook</B> on the alerts you want delivered there.</P>
      <P>Each delivery is a JSON document sent by POST. The main fields are <C>event_type</C> (always <C>alert</C>), <C>pair</C>, <C>timeframe</C>, <C>signal</C> (<C>buy</C>, <C>exit</C>, <C>stop_hit</C>, <C>move_up</C>, <C>move_down</C> or <C>move_settled</C>), <C>direction</C>, <C>indicator</C>, <C>ratio</C>, <C>usd_a</C> and <C>usd_b</C>, <C>trailing_stop</C> with its price in <C>trailing_stop_ratio</C>, each indicator's state in <C>indicators</C>, the strategy's figures in <C>backtest</C>, and a <C>chart_url</C>. Test deliveries carry <C>test: true</C>.</P>
      <P>For bots that trade, every delivery also says what to swap. <C>action</C> is <C>BUY</C> (swap token B into token A), <C>SELL</C> (swap token A back into token B) or empty for ratio-move alerts. <C>trade.sell</C> and <C>trade.buy</C> name the two tokens with every chain they live on, each with its <C>contract</C> address, <C>decimals</C> and <C>chain_id</C>. <C>trade.route</C> is <C>SWAP</C> when both tokens share a chain (given in <C>trade.shared_chain</C>) or <C>BRIDGE_AND_SWAP</C> when they do not. If <C>trade.executable</C> is <C>false</C>, a token has no known on-chain address and the bot should not trade on that delivery. TrenchView only sends the signal; your bot places the trade.</P>
      <P>Trending runner deliveries additionally carry <C>kind: trending_runner</C>, <C>signal: rotate</C>, <C>action: ROTATE</C>, and <C>rotation</C> with <C>reason</C> (<C>leader_changed</C>, <C>indicator_exit</C> or <C>stop_hit</C>), the candidate rank, 24h gain, expiry and <C>requires_acknowledgement: true</C>. For example, <B>BONK → WIF</B> sends token A = WIF, token B = BONK, trade.sell = BONK and trade.buy = WIF. The next confirmed rotation can be <B>WIF → another runner</B>, not back into a fixed base token.</P>
      <P>With a signing secret, the body is signed with HMAC-SHA256. The signature is sent as <C>sha256=…</C> in <C>X-Hub-Signature-256</C>, <C>X-Signature-256</C> and <C>X-TrenchView-Signature</C>, and as plain hex in <C>X-Webhook-Signature</C>. The address must be a public <C>https://</C> address and answer within six seconds.</P>
      <H id="telegram">Telegram bot</H>
      <P>Open <B>Connections → Telegram</B> on the Alerts page to link your account, then use these commands with the bot:</P>
      <Table head={["Command", "What it does"]} rows={[
        [<C>/start</C>, "Link your TrenchView account"], [<C>/status</C>, "Check your link and membership"],
        [<C>/alerts</C>, "List your alerts"], [<C>/mute</C>, "Pause Telegram alerts"], [<C>/unmute</C>, "Resume them"],
        [<C>/unlink</C>, "Disconnect Telegram"], [<C>/help</C>, "Show all commands"],
      ]} />
    </>,
  },
  {
    slug: "ai-assistants", section: "AI assistants", title: "Connect AI assistants",
    description: "Use TrenchView from Claude, ChatGPT, Hermes and other assistants.",
    headings: [{ id: "what", text: "What you can do" }, { id: "connect", text: "Connecting" }, { id: "api-key", text: "Hermes and other chat agents" }, { id: "tools", text: "Available tools" }],
    body: <>
      <H id="what">What you can do</H>
      <P>Ask your AI assistant for today's top gainers, compare two tokens, check your membership, or create and remove alerts — all from a chat. This is a member feature.</P>
      <Shot narrow src={cropConnect.url} alt="Connect AI popup" caption="Signed in, press Connect AI at the top of the chart page (on phones: More → Connect AI) for setup steps." />
      <H id="connect">Connecting</H>
      <P><B>Claude and ChatGPT:</B> add TrenchView as a connector in the assistant's settings using this address. The assistant opens a TrenchView sign-in window; approve access and you're done.</P>
      <Code>https://trenchview.app/mcp</Code>
      <H id="api-key">Hermes and other chat agents (API key)</H>
      <P>Agents you talk to in a chat (Hermes on Telegram or Discord, and similar) can't open a sign-in window, so they connect with a personal API key instead. No terminal or config files needed:</P>
      <Steps items={[
        <>In TrenchView, press <B>Connect AI</B> and open the <B>Hermes &amp; others</B> tab.</>,
        <>Press <B>Create API key</B>. The key starts with <C>tv_</C> and is shown only once, so copy it straight away.</>,
        <>Press <B>Copy message</B> and paste it into your chat with the agent. It tells the agent the address and the key in one go.</>,
        <>Ask it something, like "which is stronger this week, SOL or ETH?"</>,
      ]} />
      <P>If your agent asks for the details separately, the address is <C>https://trenchview.app/mcp</C> and the key goes in as the <B>Bearer token</B> (sometimes labelled API key or Authorization).</P>
      <P><B>Keeping keys safe:</B> a key lets an agent read market data and manage your alerts as you. It can't move funds or place trades. You can have up to 5 keys; each shows when it was last used, and <B>Revoke</B> cuts off any agent using it immediately. Treat a key like a password and revoke it if it ends up somewhere it shouldn't.</P>
      <H id="tools">Available tools</H>
      <Table head={["Tool", "What it does"]} rows={[
        [<C>list_top_gainers</C>, "Today's 24h top gainers list"], [<C>compare_tokens</C>, "Which of two tokens is stronger over a timeframe, plus the 1h, 4h, 24h, 7d and 30d moves"],
        [<C>get_ratio_candles</C>, "Candle-by-candle prices for a pair on any timeframe, from 5 minutes to 1 month"],
        [<C>backtest_strategy</C>, "Backtest an indicator strategy on a pair and rank indicator combinations"],
        [<C>get_membership</C>, "Your membership status"], [<C>list_alerts</C>, "Your alerts"],
        [<C>create_alert</C>, "Create a signal alert"], [<C>delete_alert</C>, "Remove an alert"],
        [<C>get_runner_status</C>, "Your tracked holding, pending rotation and last acknowledgement"],
        [<C>acknowledge_runner_signal</C>, "Confirm a settled runner swap or reject an unexecuted rotation"],
        [<C>get_recent_signals</C>, "The signals your alerts have fired, with prices, trailing stop and backtest figures"],
        [<C>set_alert_webhook</C>, "Save the address your alerts post to, and send a test"],
        [<C>get_alert_webhook</C>, "Show the saved webhook address"], [<C>remove_alert_webhook</C>, "Remove the webhook address"],
      ]} />
      <P><B>Finding tokens:</B> your agent can name a token by its ticker, its name or its CoinGecko id. Smaller tokens and tokenized stocks that aren't in the main list, such as Robinhood's PYPL, are found by their exact ticker. When several listings share a ticker, the agent is told which one was used and how to pick another.</P>
    </>,
  },
  {
    slug: "membership", section: "Membership", title: "Free vs Member",
    description: "What's included, pricing, payment options and referral codes.",
    headings: [{ id: "compare", text: "Plans" }, { id: "pay", text: "Paying" }, { id: "referral", text: "Referral codes" }, { id: "manage", text: "Manage or cancel" }],
    body: <>
      <H id="compare">Plans</H>
      <P>Choose <B>Continue with Google</B> or <B>Email me a sign-in link</B> to sign in. Already have a password? Choose <B>Use a password instead</B>. Once your membership is checked, token search, favorites, alerts, LP access, Community and Connect AI update without a page refresh. Complimentary accounts get member access without payment.</P>
      <Table head={["", "Free", "Member — $15/month"]} rows={[
        ["Tokens", "Top 3 gainers for A and B", "Every token"], ["DEX pools (Tyranno Trenches LPs)", "Top 3 trending pools", "Every pool, with search"], ["Swap from the chart", "Yes", "Yes"], ["Indicators, drawing, colours", "Yes", "Yes"],
        ["Backtesting", "Yes", "Yes"], ["Watchlist", "—", "Up to 50 pairs"], ["Community calls & chart pins", "—", "Yes"], ["Email & Telegram alerts", "—", "Yes"], ["AI assistant connections", "—", "Yes"],
      ]} />
      <Shot src={pricingShot.url} alt="Pricing page" />
      <H id="pay">Paying</H>
      <P>Join on the <a className="text-primary underline" href="/pricing">Pricing</a> page by card (renews monthly) or with Solana USDC (one month at a time). Sign in is only needed for members.</P>
      <H id="referral">Referral codes</H>
      <P>Have a referral code? Enter it at card checkout to get a <B>30-day free trial</B>, then <B>10% off</B> every month after.</P>
      <H id="manage">Manage or cancel</H>
      <P>Open the account menu and choose Manage billing to update your card or cancel. When you cancel, you keep access until the end of the period you paid for.</P>
    </>,
  },
  {
    slug: "faq", section: "Help", title: "FAQ",
    description: "Common questions about TrenchView.",
    headings: [{ id: "faq", text: "Questions" }, { id: "contact", text: "Contact" }],
    body: <>
      <H id="faq">Questions</H>
      <P><B>Why can't I open some tokens?</B> Free users can chart the top 3 gainers. Become a member to unlock all tokens.</P>
      <P><B>Do I need to refresh after signing in?</B> No. TrenchView checks your membership after sign-in and updates member features automatically. Signing out removes member access and clears the previous account's saved data from view.</P>
      <P><B>A weekly chart says "Not enough price history".</B> The token is too new for that timeframe — try a shorter one.</P>
      <P><B>I'm lost after zooming.</B> Press Reset (magnifying glass) in the toolbar, or More → Reset zoom on phones.</P>
      <P><B>Why don't I see the Swap button?</B> It only appears when both tokens are verified Solana tokens. See <a className="text-primary underline" href="/docs/swap">Swap from the chart</a>.</P>
      <P><B>Does TrenchView connect to my wallet?</B> No. Swaps open outside TrenchView and you approve them in your own wallet.</P>
      <P><B>Is an LP chart my LP return?</B> No. It is the price of one pool against another; fees and impermanent loss are not included. See <a className="text-primary underline" href="/docs/tyrano-mode">Tyranno Trenches & LP charts</a>.</P>
      <P><B>A saved pair says its listing was removed.</B> The price provider renamed or removed that asset. If a replacement with matching price history exists, the chart offers it with one tap.</P>
      <P><B>I didn't get an alert.</B> Use Send test on the Alerts page and check your spam folder or Telegram link.</P>
      <P><B>My post wasn't added to the chart.</B> The post must be public and available for embedding and you need to sign in with membership. No X account connection or developer credits are needed. See <a className="text-primary underline" href="/docs/community-calls">Community calls</a>.</P>
      <P><B>Can free users see community calls?</B> They can browse the chart, but adding posts and the community feed need a membership.</P>
      <P><B>Is this financial advice?</B> No. TrenchView is a research tool.</P>
      <H id="contact">Contact</H>
      <P>Reach us on X: <a className="text-primary underline" href="https://x.com/arubaito_app" target="_blank" rel="noreferrer">@arubaito_app</a> or <a className="text-primary underline" href="https://x.com/askrei_" target="_blank" rel="noreferrer">@askrei_</a>.</P>
    </>,
  },
];

export const getDoc = (slug: string) => DOCS.find((d) => d.slug === slug);
