import type { Candle } from "../indicators";
import { runBacktest } from "../backtest";
import { TOPICS, type Topic } from "./topics";

export const TWEET_LIMIT = 280;
/** The short ending every post can fall back on when a longer one does not fit. */
const LINK_CTA = "chart it on trenchview.app";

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
type Template = {
  key: string;
  live?: true;
  build: (t: Topic, f: PairFacts | null) => Draft | null;
  /**
   * Endings that suit this format: a question, a reason to save the post, a
   * reflection or a link. Threads carry their ending in the last reply instead.
   */
  cta?: (t: Topic, f: PairFacts | null) => string[];
};

const saveIt = (t: Topic) => `save this for the next time you ${t.situation}.`;

export const TEMPLATES: Template[] = [
  {
    key: "question-hook",
    cta: (t) => [`do you still ${t.habit}?`, `${t.howto}: trenchview.app`, "what would make you switch?", LINK_CTA],
    build: (t) => ({ text: `why do most ${t.people} still ${t.habit}?\n\nbecause ${t.pain}.\n\nhere's what to do instead: ${t.tip}.` }),
  },
  {
    key: "bold-statement",
    cta: () => ["agree or disagree?", "try it on your own pair: trenchview.app", "what's worked for you?", "test it before you trust it."],
    build: (t) => ({ text: `"${t.advice}" is wrong.\n\n${t.contrarian}.\n\nhere's what actually works: ${t.works}.` }),
  },
  {
    key: "story-opener",
    cta: (_t, f) =>
      f ? ["which pair are you watching this week?", `chart $${f.a}/$${f.b} on trenchview.app`, `would you have held $${f.a} or $${f.b}?`, "plot your own pair: trenchview.app"] : [],
    live: true,
    build: (_t, f) =>
      f && {
        text: `30 days ago 1 $${f.a} bought ${ratioText(f.ratioThen)} $${f.b}.\n\ntoday it buys ${ratioText(f.ratioNow)} (${pct(f.chg30)}).\n\nthe one thing that changed: which coin was stronger. a usd chart hides that, $${f.a}/$${f.b} shows it.`,
      },
  },
  {
    key: "mistake-hook",
    cta: () => ["run the same backtest on your pair: trenchview.app", "do you trail your stop or ride it out?", "worth knowing before your next entry.", "see every trade on trenchview.app"],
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
    cta: () => ["agree or disagree?", "change my mind.", "see it for yourself on trenchview.app", "which camp are you in?"],
    build: (t) => ({ text: `unpopular opinion: ${t.belief} is holding you back.\n\n${t.counter}.` }),
  },
  {
    key: "numbered-list",
    cta: (t) => [saveIt(t), "which one did you learn the hard way?", "what would you add?", `${t.howto}: trenchview.app`],
    build: (t) => ({
      text: `5 things i wish i knew before ${t.milestone}:\n\n① ${t.lessons[0]}\n② ${t.lessons[1]}\n③ ${t.lessons[2]}\n④ ${t.lessons[3]}\n⑤ ${t.lessons[4]}`,
    }),
  },
  {
    key: "problem-and-fix",
    cta: (t) => [saveIt(t), "try it on trenchview.app", `how do you handle ${t.problem}?`],
    build: (t) => ({
      text: `struggling with ${t.problem}?\n\ntry this:\n→ ${t.actions[0]}\n→ ${t.actions[1]}\n→ ${t.actions[2]}\n\nit takes about two minutes.`,
    }),
  },
  {
    key: "before-and-after",
    cta: () => ["what does your setup look like?", "make the switch on trenchview.app", "which side are you still on?"],
    build: (t) => ({
      text: `before: ${t.before}.\n\nnow: ${t.after}.\n\nwhat changed:\n– ${t.changes[0]}\n– ${t.changes[1]}\n– ${t.changes[2]}`,
    }),
  },
  {
    key: "simple-framework",
    cta: (t) => ["save this for later.", `what's your rule for ${t.goal}?`, "put it to work on trenchview.app"],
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
    cta: () => ["reply with yours.", "i'll go first, your turn.", LINK_CTA],
    build: (t) => ({ text: `what's one tool that changed how you handle ${t.activity}?\n\nmine: ${t.answer}.` }),
  },
  {
    key: "quick-how-to",
    cta: (t) => [saveIt(t), "try it now: trenchview.app", `what's your shortcut for ${t.activity}?`],
    build: (t) => ({
      text: `how to ${t.howto} in two minutes:\n\n① ${t.actions[0]}\n② ${t.actions[1]}\n③ ${t.actions[2]}\n\nthat's it. most people overcomplicate ${t.activity}.`,
    }),
  },
  {
    key: "relatable-moment",
    cta: () => ["tell me i'm not the only one.", "what was your last rabbit hole?", "it starts on trenchview.app"],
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

/** Stable 32-bit hash, so a day's post is the same however often it is asked for. */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

function shuffled<T>(items: T[], seed: number): T[] {
  const out = [...items];
  let state = seed;
  for (let i = out.length - 1; i > 0; i--) {
    state = (state + 0x6d2b79f5) >>> 0;
    let r = Math.imul(state ^ (state >>> 15), 1 | state);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    const j = ((r ^ (r >>> 14)) >>> 0) % (i + 1);
    const a = out[i] as T;
    out[i] = out[j] as T;
    out[j] = a;
  }
  return out;
}

/**
 * The formats to try for post number `n`, best first. Each run of `pool.length`
 * posts uses every format once in a freshly shuffled order, and a run never
 * opens with the format that closed the one before, so no format repeats twice
 * in a row and none is left out.
 */
export function formatOrder(pool: Template[], n: number, salt: string): Template[] {
  const size = pool.length;
  if (size < 2) return [...pool];
  const cycle = Math.floor(n / size);
  const order = shuffled(pool, hash(`${salt}|${cycle}`));
  const previous = shuffled(pool, hash(`${salt}|${cycle - 1}`));
  if (size > 2 && order[0] === previous[size - 1]) {
    const first = order[0] as Template;
    order[0] = order[1] as Template;
    order[1] = first;
  }
  const at = ((n % size) + size) % size;
  return [...order.slice(at), ...order.slice(0, at)];
}

/**
 * One post per slot: formats come in a shuffled order that never repeats twice
 * in a row, the topic advances on its own cycle, and the ending is picked from
 * the ones that suit the format. Text is always lowercase (the owner's writing
 * style) and never above the tweet limit.
 */
export function buildPost(day: number, variation: number, facts: PairFacts | null, mode?: "feature" | "chart"): SocialPost {
  const pool = TEMPLATES.filter((t) => (mode === "feature" ? !t.live : mode === "chart" ? t.live : true));
  const topic = TOPICS[(((day * 7 + variation * 3) % TOPICS.length) + TOPICS.length) % TOPICS.length];
  for (const template of formatOrder(pool, day + variation, mode ?? "any")) {
    if (!topic) break;
    const draft = template.build(topic, template.live ? facts : null);
    if (!draft) continue;
    let text = draft.text.toLowerCase();
    if (text.length > TWEET_LIMIT) continue;
    // A thread carries its own call to action in the last reply.
    if (!draft.thread) {
      const endings = template.cta?.(topic, template.live ? facts : null) ?? [];
      const from = endings.length ? hash(`${day}|${variation}|${template.key}`) % endings.length : 0;
      // The short link is the last resort; a post that cannot fit even that is skipped.
      const ending = [...endings.slice(from), ...endings.slice(0, from), LINK_CTA]
        .map((line) => line.toLowerCase())
        .find((line) => text.length + 2 + line.length <= TWEET_LIMIT);
      if (!ending) continue;
      text = `${text}\n\n${ending}`;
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
