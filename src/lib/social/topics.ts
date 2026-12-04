// Feature talking points for the owner's private social feed. A small fixed set:
// every string is written lowercase and kept short enough for one tweet.
export type Topic = {
  key: string;
  people: string;
  habit: string;
  pain: string;
  tip: string;
  advice: string;
  contrarian: string;
  works: string;
  belief: string;
  counter: string;
  milestone: string;
  lessons: [string, string, string, string, string];
  problem: string;
  actions: [string, string, string];
  before: string;
  after: string;
  changes: [string, string, string];
  rule: string;
  goal: string;
  steps: [[string, string], [string, string], [string, string]];
  situation: string;
  howto: string;
  activity: string;
  answer: string;
  me: string;
  later: string;
};

export const TOPICS: Topic[] = [
  {
    key: "ratio-charts",
    people: "crypto traders",
    habit: "chart every coin against the dollar",
    pain: "a usd chart can't tell you if your coin is beating the one you sold to buy it",
    tip: "chart token a priced in token b and watch which side is stronger",
    advice: "just check the usd chart",
    contrarian: "everything pumps in dollars in a bull run, so usd says little about what to hold",
    works: "charting one token against another and following the stronger side",
    belief: "pricing every coin in dollars",
    counter: "your real benchmark is the coin you could have held instead. chart a against b and the answer is on screen",
    milestone: "rotating between coins",
    lessons: ["usd gains can still be losses", "the ratio is the real chart", "strength shows up early", "indicators work on ratios too", "rotate, don't marry a bag"],
    problem: "knowing when to rotate",
    actions: ["pick the coin you hold", "price it in the coin you want", "read the ratio trend, not the usd one"],
    before: "ten usd charts open, guessing which coin was stronger",
    after: "one chart of a priced in b",
    changes: ["one ratio instead of two charts", "indicators on the pair itself", "rotation ideas you can actually test"],
    rule: "a/b",
    goal: "picking the stronger coin",
    steps: [["a", "the coin you hold"], ["b", "the coin you'd swap into"], ["a/b", "rising means a is winning, falling means b is"]],
    situation: "feel like swapping bags",
    howto: "find the stronger of two coins",
    activity: "comparing coins",
    answer: "charting one token priced in another instead of usd",
    me: "check if $sol is beating $eth",
    later: "charting $bonk against $wif on the 5m with four indicators stacked",
  },
  {
    key: "trailing-stop",
    people: "traders",
    habit: "set a fixed stop loss and forget it",
    pain: "a fixed stop never moves up, so a winner can round-trip all the way back",
    tip: "use a trailing stop that sits 1 atr under the close and only ever ratchets up",
    advice: "set your stop and take profit, then walk away",
    contrarian: "a fixed take profit caps the trades that pay for the losers",
    works: "a trailing stop 1 atr below the close that only moves up",
    belief: "a fixed take profit",
    counter: "it sells your best trades early. a trailing stop that only ratchets up lets winners run and still gets you out",
    milestone: "using stop losses",
    lessons: ["fixed stops go stale fast", "take profits cap winners", "trail by volatility (atr)", "a stop should only move up", "backtest it before you trust it"],
    problem: "giving back your gains",
    actions: ["open your pair on the chart", "turn on trailing stop in the backtest", "see where every trade would have exited"],
    before: "fixed stop, fixed target, fingers crossed",
    after: "one trailing stop that follows the trade",
    changes: ["starts 1 atr under entry", "ratchets up with higher closes", "never moves down"],
    rule: "ratchet",
    goal: "exits",
    steps: [["start", "1 atr below your entry"], ["trail", "1 atr below each higher close"], ["never", "move it down"]],
    situation: "enter a trade",
    howto: "see where a trailing stop would have got you out",
    activity: "exits",
    answer: "a 1 atr trailing stop drawn right on the chart",
    me: "move my stop once",
    later: "backtesting trailing stops on pairs i don't even hold",
  },
  {
    key: "backtest",
    people: "traders",
    habit: "trust an indicator without testing it",
    pain: "a setup that looks great on one chart can lose on the pair you actually trade",
    tip: "backtest it on your exact pair and timeframe before you risk anything",
    advice: "this indicator just works",
    contrarian: "no indicator works on every pair and every timeframe",
    works: "backtesting the combo on your pair and comparing it to simply holding",
    belief: "stacking more indicators",
    counter: "more signals isn't more edge. backtest every combination on your pair and keep only what the numbers support",
    milestone: "trusting an indicator",
    lessons: ["test it on your pair", "compare it to buy & hold", "win rate isn't return", "check the drawdown too", "past results aren't promises"],
    problem: "indicators that stop working",
    actions: ["pick your pair and timeframe", "switch on the indicators you use", "read the backtest against buy & hold"],
    before: "screenshots of setups that worked once",
    after: "a backtest on the exact pair i trade",
    changes: ["return next to buy & hold", "win rate and max drawdown", "every indicator combo ranked"],
    rule: "prove it",
    goal: "choosing indicators",
    steps: [["pair", "test the one you trade"], ["benchmark", "compare it to buy & hold"], ["combo", "rank the mixes, keep the best"]],
    situation: "find a new indicator",
    howto: "backtest a strategy on any token pair",
    activity: "strategy testing",
    answer: "a backtester built into the chart, so the test uses the same candles i'm looking at",
    me: "test one strategy",
    later: "ranking nine indicators against each other at 2am",
  },
  {
    key: "alerts",
    people: "traders",
    habit: "stare at charts waiting for a signal",
    pain: "signals don't wait for you to be at your desk",
    tip: "set an alert that fires only when all your indicators agree, sent to telegram or email",
    advice: "you have to watch the chart",
    contrarian: "watching doesn't make a signal come faster, it makes you force trades",
    works: "an alert that pings you when up to five indicators line up",
    belief: "more screen time",
    counter: "hours of watching leads to forced trades. let an alert tell you when your indicators agree and go live your life",
    milestone: "setting price alerts",
    lessons: ["price alerts aren't signals", "combine your indicators", "one good ping beats ten", "add a trailing stop exit", "telegram gets read faster"],
    problem: "missing your entries",
    actions: ["set up the chart how you trade it", "hit add alert", "pick telegram or email"],
    before: "checking charts every twenty minutes",
    after: "a ping when my setup actually triggers",
    changes: ["up to five indicators in one alert", "a trailing stop exit message", "telegram or email delivery"],
    rule: "agree",
    goal: "alerts worth reading",
    steps: [["stack", "up to five indicators"], ["agree", "it fires only when all of them line up"], ["exit", "a trailing stop tells you when it's over"]],
    situation: "set an alert",
    howto: "get pinged when your setup triggers",
    activity: "alerts",
    answer: "one alert that waits for all my indicators to agree",
    me: "set one alert",
    later: "getting telegram pings for pairs i forgot i was watching",
  },
  {
    key: "connect-ai",
    people: "traders",
    habit: "paste chart screenshots into an ai",
    pain: "the ai is guessing from a picture",
    tip: "connect your ai agent to trenchview and let it compare pairs, backtest and set alerts itself",
    advice: "ai can't read charts",
    contrarian: "it can when you give it the data instead of a picture",
    works: "connecting your agent straight to the charting tool",
    belief: "pasting screenshots into ai",
    counter: "it's reading pixels. connect it to the data and it can compare tokens, run backtests and manage alerts for you",
    milestone: "using ai for trading research",
    lessons: ["screenshots aren't data", "give the agent real tools", "let it run the backtest", "make it show the numbers", "you still make the call"],
    problem: "getting real chart answers from your ai",
    actions: ["open connect ai on trenchview", "add the server to your agent", "ask it to backtest a pair"],
    before: "describing charts to an ai in words",
    after: "my agent pulls the numbers itself",
    changes: ["it compares any two tokens", "it runs the same backtest as the chart", "it sets and lists my alerts"],
    rule: "tools first",
    goal: "ai trading research",
    steps: [["connect", "give the agent the charting tools"], ["ask", "which token is stronger, and why"], ["verify", "check its numbers on the chart"]],
    situation: "ask an ai about a trade",
    howto: "let your ai agent backtest a pair",
    activity: "ai research",
    answer: "an mcp connection between my agent and my charts",
    me: "ask my agent one question",
    later: "it's backtesting pairs while i make coffee",
  },
];

/** Indicator spotlights describe the chart, not a promise of trading returns. */
export const INDICATOR_SUBJECTS = [
  { key: "ema", name: "ema", detail: "compare the 21 and 55 ema", reading: "a faster average against a slower one" },
  { key: "sma", name: "sma", detail: "check the 200 sma", reading: "the pair against its long-term average" },
  { key: "bb", name: "bollinger bands", detail: "watch the bands widen and narrow", reading: "volatility around the pair's average" },
  { key: "supertrend", name: "supertrend", detail: "follow the volatility-based trend line", reading: "the pair's trend direction" },
  { key: "vwap", name: "vwap bands", detail: "compare price to the volume-weighted line", reading: "price relative to volume-weighted value" },
  { key: "sr", name: "support & resistance", detail: "mark the pair's support and resistance", reading: "levels where the pair has reacted" },
  { key: "fib", name: "auto fibonacci", detail: "check the automatic retracement levels", reading: "retracement levels on the pair itself" },
  { key: "rsi", name: "rsi", detail: "read the 14-period rsi", reading: "momentum in the ratio, not the dollar price" },
  { key: "macd", name: "macd", detail: "compare the macd line, signal and histogram", reading: "changes in the pair's momentum" },
  { key: "adx", name: "adx / di", detail: "read adx strength alongside the di lines", reading: "trend strength separately from direction" },
] as const;

for (const { key, name, detail, reading } of INDICATOR_SUBJECTS) {
  TOPICS.push({
    key,
    people: "pair traders",
    habit: "read indicators only on usd charts",
    pain: "dollar strength isn't relative strength",
    tip: `use ${name} on your token pair`,
    advice: "the usd chart tells you enough",
    contrarian: `your ${name} reading changes with the benchmark`,
    works: `reading ${name} on the pair you trade`,
    belief: "ignoring the pair's own indicators",
    counter: `${name} shows ${reading}. test it on your exact pair`,
    milestone: `using ${name}`,
    lessons: ["pick your pair", "choose a timeframe", detail, "check the context", "no signal is a guarantee"],
    problem: `reading ${name} on a pair`,
    actions: ["open your token pair", `turn on ${name}`, detail],
    before: `${name} on separate usd charts`,
    after: `${name} on the ratio itself`,
    changes: ["one pair chart", reading, "the same timeframe throughout"],
    rule: name,
    goal: "pair analysis",
    steps: [["pair", "pick a and b"], ["indicator", `enable ${name}`], ["read", detail]],
    situation: "compare two tokens",
    howto: `use ${name} on a token pair`,
    activity: "pair analysis",
    answer: `${name} on a ratio chart: ${reading}`,
    me: `check ${name} on one pair`,
    later: `comparing ${name} across token pairs instead of usd charts`,
  });
}
