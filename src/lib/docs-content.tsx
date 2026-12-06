import type { ReactNode } from "react";
import appFull from "@/assets/docs/app-full-v2.png.asset.json";
import appLight from "@/assets/docs/app-light.png.asset.json";
import appIndicators from "@/assets/docs/app-indicators.png.asset.json";
import pricingShot from "@/assets/docs/pricing.png.asset.json";
import toolbar from "@/assets/docs/toolbar-v2.png.asset.json";
import headerControls from "@/assets/docs/header-controls.png.asset.json";
import mobileShot from "@/assets/docs/mobile.png.asset.json";
import mobileMore from "@/assets/docs/mobile-more.png.asset.json";
import drawtools from "@/assets/docs/drawtools.png.asset.json";
import cropTokens from "@/assets/docs/crop-tokenpicker.png.asset.json";
import cropIndicators from "@/assets/docs/crop-indicators.png.asset.json";
import cropTimeframes from "@/assets/docs/crop-timeframes.png.asset.json";
import cropConnect from "@/assets/docs/crop-connectai.png.asset.json";
import cropBacktest from "@/assets/docs/crop-backtest.png.asset.json";
import shareCallPopup from "@/assets/docs/share-call-popup.png.asset.json";
import addExistingPost from "@/assets/docs/add-existing-post.png.asset.json";
import communityPanel from "@/assets/docs/community-panel.png.asset.json";
import chartCallPin from "@/assets/docs/chart-call-pin.png.asset.json";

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
      <Shot src={appFull.url} alt="TrenchView chart page" caption="The chart page: the pair, its daily move and Post Your Call / Pin to Chart sit along the top of the chart." />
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
      <Hint>Example: "$IRYS is down 1.68% against $ICNT in the last day" means IRYS lost 1.68% of its value <em>measured in ICNT</em>.</Hint>
      <H id="gainers">24h top gainers</H>
      <P>The token lists are ranked by 24-hour % gain, after filtering out stablecoins, wrapped/bridged tokens and very low volume or market cap coins. When you open the chart, the #1 and #2 gainers load automatically so there's always something live to look at.</P>
      <H id="data">Market data</H>
      <P>Token discovery and rankings use <B>CoinGecko</B>, with additional <B>Hyperliquid spot, perpetual and HIP-3</B> markets available in the token pickers. For CoinGecko tokens, prices are checked in this order: <B>Binance → Hyperliquid spot → CoinGecko</B>. Exchange prices must match that exact token’s reference price. Hyperliquid instruments use their own market history: a HIP-3 stock perpetual is never merged with a tokenized stock or another deployer’s product. CoinMarketCap is no longer used.</P>
      <P>The small icons beside the chart tickers show the source of the loaded prices. Icons in search results show where the asset is listed; hover over an icon for its name. History is cached by source and timeframe, and ratio candles only cover dates when both assets have price data. Hyperliquid returns up to 5,000 recent candles; long timeframes depend on the instrument’s launch date.</P>
      <UL items={["Rankings refresh every few minutes.", "Very new tokens may not have enough history for weekly or monthly views — you'll see a \"Not enough price history\" message."]} />
    </>,
  },
  {
    slug: "quick-start", section: "Getting started", title: "Quick start",
    description: "Open your first ratio chart in under a minute.",
    headings: [{ id: "steps", text: "Steps" }, { id: "reading", text: "Reading the chart" }],
    body: <>
      <H id="steps">Steps</H>
      <UL items={[<>Go to <a className="text-primary underline" href="/app">Launch Charts</a>.</>, "The top two 24h gainers load as Token A and Token B.", "Pick a different Token A or B from the toolbar below the chart.", "Change the timeframe (1D by default).", "Add indicators or run a backtest."]} />
      <P>Theme and chart colours live at the top right: the <B>moon</B> button switches dark/light and the <B>chart</B> button cycles candle colours. When signed in, both sit at the top of your account menu.</P>
      <Shot narrow src={headerControls.url} alt="Top right controls" caption="Connect AI, the moon (theme) and chart (colours) buttons, and Sign in." />
      <Shot src={toolbar.url} alt="Chart toolbar" caption="The toolbar: Token A, switch assets, Token B, timeframe, Reset, Backtest and Indicators." />
      <H id="reading">Reading the chart</H>
      <P>The line next to the pair name tells you in plain words who's winning over the last day (on phones it sits just above the chart). Up = Token A is stronger. Down = Token B is stronger.</P>
    </>,
  },
  {
    slug: "tokens-and-timeframes", section: "Using the chart", title: "Tokens & timeframes",
    description: "Picking tokens, swapping the pair, timeframes and Reset.",
    headings: [{ id: "pick", text: "Picking tokens" }, { id: "swap", text: "Swapping the pair" }, { id: "tf", text: "Timeframes" }, { id: "zoom", text: "Zoom & reset" }],
    body: <>
      <H id="pick">Picking tokens</H>
      <P>Click Token A or Token B to open the list. Top 24h gainers appear first; type to search any token by name or ticker. Stablecoins and bridged tokens are hidden by default.</P>
      <Shot narrow src={cropTokens.url} alt="Token picker" caption="Token list ranked by 24h gain. Free users can pick from the top 3." />
      <H id="swap">Swapping the pair</H>
      <P>The arrows button between Token A and Token B switches the two assets, so you see B priced in A instead.</P>
      <H id="tf">Timeframes</H>
      <P>Choose from 5m, 15m, 1H, 4H, 12H, 1D, 1W and 1M.</P>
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
      <P>Enable <B>USD Anchor</B> in Indicators (on mobile, open ⋯ first). The line tracks a basket initially split equally between Token A and Token B in USD, using the same underlying quotes and dates as the ratio candles. It starts at the first shared candle close: anchor = starting ratio × ((A USD / starting A USD + B USD / starting B USD) / 2).</P>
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
      <P>The left rail holds trend lines, horizontal lines, boxes, a measuring ruler, text and emoji notes. Below them: undo, clear all drawings and fit chart.</P>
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
    slug: "watchlist", section: "Using the chart", title: "Watchlist",
    description: "Save pairs and check how they moved — members only.",
    headings: [{ id: "save", text: "Saving pairs" }, { id: "dock", text: "The watchlist panel" }],
    body: <>
      <H id="save">Saving pairs</H>
      <P>Click the ☆ star next to the pair name to save it. Members can save up to <B>50 pairs</B>.</P>
      <H id="dock">The watchlist panel</H>
      <P>Open the Watchlist tab on the right edge of the chart. The tab you're on shows in purple; close the panel with the <B>✕</B>. Each row shows the pair and its 24h change; click a row to load it, or remove it with the delete button. The same panel has a <B>Community</B> tab — see <a className="text-primary underline" href="/docs/community-calls">Community calls</a>.</P>
      <Hint>The watchlist is a member feature.</Hint>
    </>,
  },
  {
    slug: "community-calls", section: "Community", title: "Community calls",
    description: "Post a call on X, pin it to the exact candle and watch how it played out.",
    headings: [{ id: "post", text: "Post your call" }, { id: "existing", text: "Add an existing post" }, { id: "pins", text: "Pins on the chart" }, { id: "feed", text: "The Community panel" }, { id: "rules", text: "How posts are matched" }],
    body: <>
      <H id="post">Post your call</H>
      <P>Press <B>𝕏 Post Your Call</B> at the top right of the chart (below the chart on phones). The window opens like X's own composer with your text already written — <C>Watching $IRYS vs $ICNT on TrenchView.</C> — plus the chart link and a snapshot of the chart itself.</P>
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
      <P>Open the <B>Community</B> tab on the right edge of the chart, next to Watchlist. It lists every call members have added, across all pairs, newest first. Click any post to load that chart with the call in place.</P>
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
    headings: [{ id: "layout", text: "Layout" }, { id: "more", text: "The ⋯ menu" }, { id: "tools", text: "Drawing tools" }],
    body: <>
      <H id="layout">Layout</H>
      <P>The logo, Connect AI and your menu share the top line, with the "up/down" line just below. The pair name, price and timeframe sit on one line inside the chart.</P>
      <Shot narrow src={mobileShot.url} alt="Phone layout" caption="The chart on a phone." />
      <UL items={[
        "Below the chart: Post Your Call and Pin to Chart on the left, the watchlist star and Community icon on the right.",
        "Bottom row: Token A, Token B, timeframe and the ⋯ button, all on one line.",
      ]} />
      <H id="more">The ⋯ menu</H>
      <P>Tap <B>⋯</B> for <B>Invert pair</B>, <B>Reset</B>, <B>Backtest</B> and <B>Indicators</B>.</P>
      <Shot narrow src={mobileMore.url} alt="More menu" caption="The ⋯ menu open." />
      <H id="tools">Drawing tools</H>
      <P>Drawing tools are tucked away on phones. Tap the small <B>›</B> arrow on the left of the chart to open them, and the arrow again to hide them.</P>
    </>,
  },
  {
    slug: "backtesting", section: "Strategies", title: "Backtesting",
    description: "Test indicator combos on any ratio chart.",
    headings: [{ id: "run", text: "Running a backtest" }, { id: "rules", text: "Strategy rules" }, { id: "results", text: "Reading results" }, { id: "rank", text: "Rank Combos" }],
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
      <Hint tone="warn">Past results don't guarantee future returns. Backtests are for research, not financial advice.</Hint>
    </>,
  },
  {
    slug: "stop-loss-take-profit", section: "Strategies", title: "Trailing Stop",
    description: "Add a 1× ATR trailing stop to any backtest or signal alert.",
    headings: [{ id: "what", text: "What it does" }, { id: "how", text: "How it's calculated" }],
    body: <>
      <H id="what">What it does</H>
      <P>In the backtest panel, switch <B>Trailing Stop</B> On. It closes a trade early, before the indicator's own exit signal, and follows the trade up so gains are protected as the pair rises. The same option is available when you create a signal alert.</P>
      <H id="how">How it's calculated</H>
      <UL items={["It uses ATR — the average size of a candle's move over the last 14 candles.", "The stop starts 1× ATR below your entry.", "After each candle closes, the stop moves up to 1× ATR below that close if that is higher. It never moves down.", "If price falls to the stop, the trade closes there and waits for a fresh signal.", "The stop is drawn on the chart as a faint dashed red line that steps up through each trade.", "Trades show the exit reason, and results show how often the stop was hit."]} />
    </>,
  },
  {
    slug: "alerts", section: "Alerts", title: "Signal alerts",
    description: "Get email or Telegram alerts when a signal fires on a pair.",
    headings: [{ id: "create", text: "Creating an alert" }, { id: "delivery", text: "Delivery" }, { id: "telegram", text: "Telegram bot" }],
    body: <>
      <H id="create">Creating an alert</H>
      <P>Members can open <B>Alerts</B> from the account menu, pick a pair, a timeframe and up to five indicators (e.g. EMA, RSI, Supertrend), and choose email or Telegram. With several indicators, the alert fires only when all of them agree. Tick <B>Trailing stop</B> to also be told when the stop is hit. Use <B>Send test</B> to make sure delivery works.</P>
      <H id="delivery">Delivery</H>
      <UL items={["Signals are checked every five minutes.", "You get one message when a signal starts and one when it ends — no repeats.", "With the trailing stop on, you get an exit message when the stop is hit, and the next buy message only after the signal resets.", "Email goes to your account email, or a different address if you enter one.", "Alerts pause automatically if your membership ends."]} />
      <H id="telegram">Telegram bot</H>
      <P>Link Telegram from the Alerts page, then use these commands with the bot:</P>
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
    headings: [{ id: "what", text: "What you can do" }, { id: "connect", text: "Connecting" }, { id: "tools", text: "Available tools" }],
    body: <>
      <H id="what">What you can do</H>
      <P>Ask your AI assistant for today's top gainers, compare two tokens, check your membership, or create and remove alerts — all from a chat. This is a member feature.</P>
      <Shot narrow src={cropConnect.url} alt="Connect AI popup" caption="Press Connect AI at the top of the chart page for setup steps." />
      <H id="connect">Connecting</H>
      <P>Add TrenchView as a connector (remote MCP server) in your assistant's settings using this address — don't paste it into a chat message:</P>
      <Code>https://trenchview.app/mcp</Code>
      <P>Your assistant opens a TrenchView sign-in window; approve access and you're done. For Hermes:</P>
      <Code>hermes mcp add trenchview https://trenchview.app/mcp</Code>
      <H id="tools">Available tools</H>
      <Table head={["Tool", "What it does"]} rows={[
        [<C>list_top_gainers</C>, "Today's 24h top gainers list"], [<C>compare_tokens</C>, "Which of two tokens is stronger over a timeframe"],
        [<C>backtest_strategy</C>, "Backtest an indicator strategy on a pair and rank indicator combinations"],
        [<C>get_membership</C>, "Your membership status"], [<C>list_alerts</C>, "Your alerts"],
        [<C>create_alert</C>, "Create a signal alert"], [<C>delete_alert</C>, "Remove an alert"],
      ]} />
    </>,
  },
  {
    slug: "membership", section: "Membership", title: "Free vs Member",
    description: "What's included, pricing, payment options and referral codes.",
    headings: [{ id: "compare", text: "Plans" }, { id: "pay", text: "Paying" }, { id: "referral", text: "Referral codes" }, { id: "manage", text: "Manage or cancel" }],
    body: <>
      <H id="compare">Plans</H>
      <Table head={["", "Free", "Member — $15/month"]} rows={[
        ["Tokens", "Top 3 gainers for A and B", "Every token"], ["Indicators, drawing, colours", "Yes", "Yes"],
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
      <P><B>A weekly chart says "Not enough price history".</B> The token is too new for that timeframe — try a shorter one.</P>
      <P><B>I'm lost after zooming.</B> Press Reset (magnifying glass) in the toolbar, or in the ⋯ menu on phones.</P>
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
