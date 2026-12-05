import type { Candle } from "../indicators";
import { runBacktest } from "../backtest";
import { TOPICS, type Topic } from "./topics";

export const TWEET_LIMIT = 280;
const CTA = "chart it on trenchview.app";

/** Real numbers for one pair, taken from the same candles and backtest as the chart. */
export type PairFacts = {
  a: string;
  b: string;
  candles: number;
  asOf: number;
  ratioThen: number;
  ratioNow: number;
  chg30: number;
  strategyReturn: number;
  buyHold: number;
  trades: number;
  stopped: number;
  winRate: number;
  inTrade: boolean;
};

/** Daily-candle facts for a pair; null when there is too little history to say anything. */
export function pairFacts(symbolA: string, symbolB: string, candles: Candle[]): PairFacts | null {
  if (candles.length < 60) return null;
  const last = candles[candles.length - 1];
  const then = candles[candles.length - 31];
  if (!last || !then) return null;
  if (!(then.close > 0) || !(last.close > 0)) return null;
  const bt = runBacktest(candles, ["supertrend"], true);
  return {
    a: symbolA,
    b: symbolB,
    candles: candles.length,
    asOf: last.time,
    ratioThen: then.close,
    ratioNow: last.close,
    chg30: (last.close / then.close - 1) * 100,
    strategyReturn: bt.stats.totalReturn,
    buyHold: bt.stats.buyHold,
    trades: bt.stats.trades,
    stopped: bt.stats.stopped,
    winRate: bt.stats.winRate,
    inTrade: bt.trades.some((t) => t.exitTime === null),
  };
}

const pct = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(1)}%`;

/** Four meaningful digits without exponent notation, for ratios of any magnitude. */
export function ratioText(v: number): string {
  if (!(v > 0)) return "0";
  if (v >= 1000) return v.toFixed(0);
  const decimals = Math.min(12, Math.max(0, 3 - Math.floor(Math.log10(v))));
  const fixed = v.toFixed(decimals);
  return fixed.includes(".") ? fixed.replace(/0+$/, "").replace(/\.$/, "") : fixed;
}

type Draft = { text: string; thread?: string[] };
type Template = { key: string; live?: true; build: (t: Topic, f: PairFacts | null) => Draft | null };

export const TEMPLATES: Template[] = [
  {
    key: "question-hook",
    build: (t) => ({ text: `why do most ${t.people} still ${t.habit}?\n\nbecause ${t.pain}.\n\nhere's what to do instead: ${t.tip}.` }),
  },
  {
    key: "bold-statement",
    build: (t) => ({ text: `"${t.advice}" is wrong.\n\n${t.contrarian}.\n\nhere's what actually works: ${t.works}.` }),
  },
  {
    key: "story-opener",
    live: true,
    build: (_t, f) =>
      f && {
        text: `30 days ago 1 $${f.a} bought ${ratioText(f.ratioThen)} $${f.b}.\n\ntoday it buys ${ratioText(f.ratioNow)} (${pct(f.chg30)}).\n\nthe one thing that changed: which coin was stronger. a usd chart hides that, $${f.a}/$${f.b} shows it.`,
      },
  },
  {
    key: "mistake-hook",
    live: true,
    build: (_t, f) => {
      if (!f || f.trades < 3 || f.stopped < 1) return null;
      const lesson =
        f.strategyReturn >= f.buyHold
          ? `stopped out isn't losing. it still returned ${pct(f.strategyReturn)} vs ${pct(f.buyHold)} for buy & hold.`
          : `a stop protects you, it doesn't promise you beat holding. ${pct(f.strategyReturn)} vs ${pct(f.buyHold)} for buy & hold.`;
      return {
        text: `${f.stopped} out of ${f.trades} supertrend trades on $${f.a}/$${f.b} hit the trailing stop in the past year.\n\ni found this out when i ran the backtest.\n\nwhat it taught me: ${lesson}`,
      };
    },
  },
  {
    key: "contrarian-take",
    build: (t) => ({ text: `unpopular opinion: ${t.belief} is holding you back.\n\n${t.counter}.` }),
  },
  {
    key: "numbered-list",
    build: (t) => ({
      text: `5 things i wish i knew before ${t.milestone}:\n\n① ${t.lessons[0]}\n② ${t.lessons[1]}\n③ ${t.lessons[2]}\n④ ${t.lessons[3]}\n⑤ ${t.lessons[4]}`,
    }),
  },
  {
    key: "problem-and-fix",
    build: (t) => ({
      text: `struggling with ${t.problem}?\n\ntry this:\n→ ${t.actions[0]}\n→ ${t.actions[1]}\n→ ${t.actions[2]}\n\nit takes about two minutes.`,
    }),
  },
  {
    key: "before-and-after",
    build: (t) => ({
      text: `before: ${t.before}.\n\nnow: ${t.after}.\n\nwhat changed:\n– ${t.changes[0]}\n– ${t.changes[1]}\n– ${t.changes[2]}`,
    }),
  },
  {
    key: "simple-framework",
    build: (t) => ({
      text: `the ${t.rule} rule for ${t.goal}:\n\n${t.steps.map(([name, meaning]) => `${name}: ${meaning}.`).join("\n")}\n\nuse it next time you ${t.situation}.`,
    }),
  },
  {
    key: "thread-teaser",
    live: true,
    build: (_t, f) => {
      if (!f || f.trades < 1) return null;
      const pair = `$${f.a}/$${f.b}`;
      return {
        text: `i ran ${f.candles} daily candles of ${pair} through the trenchview backtester.\n\nhere are the 3 lessons that made the cut. 🧵`,
        thread: [
          `1/ supertrend with a trailing stop returned ${pct(f.strategyReturn)}. buy & hold returned ${pct(f.buyHold)}. ${f.trades} trades, ${f.winRate.toFixed(0)}% of them winners.`,
          `2/ ${f.stopped} of those ${f.trades} trades ended on the trailing stop. it sits 1 atr under the close and only ratchets up, never down.`,
          `3/ right now the strategy is ${f.inTrade ? "in a trade" : "sitting out"} on ${pair}. past results don't predict the next one, so run it yourself: trenchview.app`,
        ],
      };
    },
  },
  {
    key: "open-question",
    build: (t) => ({ text: `what's one tool that changed how you handle ${t.activity}?\n\nmine: ${t.answer}.` }),
  },
  {
    key: "quick-how-to",
    build: (t) => ({
      text: `how to ${t.howto} in two minutes:\n\n① ${t.actions[0]}\n② ${t.actions[1]}\n③ ${t.actions[2]}\n\nthat's it. most people overcomplicate ${t.activity}.`,
    }),
  },
  {
    key: "relatable-moment",
    build: (t) => ({ text: `me: i'll just ${t.me}.\n\nalso me, 2 hours later: ${t.later}.` }),
  },
];

export type SocialPost = {
  tweet: string;
  thread: string[];
  template: string;
  topic: string;
  characters: number;
};

/** Whole days since the Unix epoch, in UTC. */
export const dayNumber = (date: Date) => Math.floor(date.getTime() / 86_400_000);

/**
 * One post per day: the template advances daily and the topic on its own cycle,
 * so every template meets every topic before a combination repeats. Text is
 * always lowercase (the owner's writing style) and never above the tweet limit.
 */
export function buildPost(day: number, variation: number, facts: PairFacts | null, mode?: "feature" | "chart"): SocialPost {
  for (let i = 0; i < TEMPLATES.length; i++) {
    const template = TEMPLATES[(((day + variation + i) % TEMPLATES.length) + TEMPLATES.length) % TEMPLATES.length];
    const topic = TOPICS[(((day * 7 + variation * 3) % TOPICS.length) + TOPICS.length) % TOPICS.length];
    if (!template || !topic) continue;
    if (mode === "feature" && template.live) continue;
    if (mode === "chart" && !template.live) continue;
    const draft = template.build(topic, facts);
    if (!draft) continue;
    let text = draft.text.toLowerCase();
    if (text.length > TWEET_LIMIT) continue;
    // A thread carries its own call to action in the last reply.
    if (!draft.thread) {
      const proof = facts ? `\n\n$${facts.a}/$${facts.b} is ${pct(facts.chg30)} in 30 days.` : "";
      const mentionsPair = facts ? text.includes(`$${facts.a}/$${facts.b}`.toLowerCase()) : true;
      const withAll = `${text}${mentionsPair ? "" : proof}\n\n${CTA}`.toLowerCase();
      const withCta = `${text}\n\n${CTA}`;
      // Every post ends on the call to action; one that cannot fit it is skipped.
      if (withCta.length > TWEET_LIMIT) continue;
      text = withAll.length <= TWEET_LIMIT ? withAll : withCta;
    }
    return {
      tweet: text,
      thread: (draft.thread ?? []).map((reply) => reply.toLowerCase()),
      template: template.key,
      topic: template.live ? "live-pair" : topic.key,
      characters: text.length,
    };
  }
  throw new Error("No template produced a post.");
}
