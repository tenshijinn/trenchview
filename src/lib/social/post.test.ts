import { describe, expect, it } from "vitest";
import { buildPost, pairFacts, ratioText, TEMPLATES, TWEET_LIMIT, type PairFacts } from "./post";
import { TOPICS } from "./topics";
import { signCard, verifyCard } from "./card-sign";
import { pickPair } from "./pair-data";
import { CARD_H, CARD_W, renderCard } from "./card-png";
import { readdirSync } from "node:fs";
import { FEATURE_SHOTS, shotFor } from "./feature-shots";
import { SHOT_POINTERS } from "./feature-shot-pointers";
import type { Candle } from "../indicators";

const facts: PairFacts = {
  a: "SOL", b: "BTC", candles: 365, asOf: 1_800_000_000, ratioThen: 0.00151234, ratioNow: 0.00174321,
  chg30: 15.27, strategyReturn: 118.98, buyHold: -117.57, trades: 10, stopped: 8, winRate: 50, inTrade: true,
};

describe("feature screenshots", () => {
  it("has several screenshots for every feature topic", () => {
    for (const topic of TOPICS) {
      expect(FEATURE_SHOTS[topic.key]?.length ?? 0, topic.key).toBeGreaterThanOrEqual(3);
    }
  });

  it("never repeats an image when a feature comes round again", () => {
    for (const topic of TOPICS) {
      for (let day = 20000; day < 20000 + TOPICS.length * 12; day += TOPICS.length) {
        const shot = shotFor(topic.key, day, 0);
        expect(shot).toMatch(/^\/__l5e\/assets-v1\/.+\.jpg$/);
        expect(shotFor(topic.key, day + TOPICS.length, 0)).not.toBe(shot);
      }
    }
  });

  it("uses every screenshot of a feature before starting over", () => {
    const shots = FEATURE_SHOTS["drag-n-swap"]!;
    const used = new Set(shots.map((_, i) => shotFor("drag-n-swap", 20000 + i * TOPICS.length, 0)));
    expect(used.size).toBe(shots.length);
    expect(shots.length).toBeGreaterThanOrEqual(5);
  });

  it("lists every uploaded screenshot", () => {
    const files = readdirSync("src/assets/social").filter((f) => f.endsWith(".asset.json")).sort();
    expect(SHOT_POINTERS.map(([file]) => file)).toEqual(files);
  });

  it("has no screenshot for the live-number posts", () => {
    expect(shotFor("live-pair", 20000, 0)).toBeNull();
  });
});

describe("daily social post", () => {
  it("keeps feature posts independent of an unrelated ZEC/XRP market pair", () => {
    const unrelated = { ...facts, a: "ZEC", b: "XRP", chg30: 27.5 };
    for (let day = 0; day < TEMPLATES.length * TOPICS.length; day++) {
      expect(buildPost(day, 0, unrelated, "feature")).toEqual(buildPost(day, 0, null, "feature"));
      const automatic = buildPost(day, 0, unrelated);
      if (automatic.topic !== "live-pair") {
        expect(automatic).toEqual(buildPost(day, 0, null));
      }
    }
  });

  it("keeps chart posts dependent on their own exact pair facts", () => {
    const zec = { ...facts, a: "ZEC", b: "XRP", chg30: 27.5 };
    for (let day = 0; day < TEMPLATES.length; day++) {
      const original = buildPost(day, 0, facts, "chart");
      const changed = buildPost(day, 0, zec, "chart");
      expect(original.topic).toBe("live-pair");
      expect(changed.topic).toBe("live-pair");
      expect(changed).not.toEqual(original);
    }
  });

  it("rotates through every chart indicator except usd anchor as a subject", () => {
    const subjects = new Set<string>();
    for (let day = 0; day < TEMPLATES.length * TOPICS.length; day++) {
      subjects.add(buildPost(day, 0, null).topic);
    }
    for (const key of ["ema", "sma", "bb", "supertrend", "vwap", "sr", "fib", "rsi", "macd", "adx"]) {
      expect(subjects.has(key)).toBe(true);
    }
    expect(subjects.has("usd-anchor")).toBe(false);
    expect(TOPICS.some((topic) => topic.key === "usd-anchor")).toBe(false);
  });

  it("is always lowercase and within the tweet limit, for every format and topic", () => {
    const seen = new Set<string>();
    for (const f of [facts, { ...facts, a: "JUP", b: "WIF", strategyReturn: -40, buyHold: 12 }, null]) {
      for (let day = 0; day < 4000; day++) {
        const post = buildPost(day, 0, f);
        seen.add(`${post.template}|${post.topic}`);
        for (const text of [post.tweet, ...post.thread]) {
          expect(text).toBe(text.toLowerCase());
          expect(text.length).toBeLessThanOrEqual(TWEET_LIMIT);
        }
      }
    }
    // 10 feature formats x every topic, plus the 3 live-data formats.
    expect(seen.size).toBe(10 * TOPICS.length + 3);
  });

  it("never uses the same format twice in a row, and uses every format before repeating", () => {
    for (const [mode, variation, size] of [["feature", 0, 10], ["chart", 1, 3]] as const) {
      let previous = "";
      for (let day = 20000; day < 20600; day++) {
        const format = buildPost(day, variation, facts, mode).template;
        expect(format, `${mode} day ${day}`).not.toBe(previous);
        previous = format;
      }
      const start = Math.ceil(20000 / size) * size - variation;
      const run = new Set(Array.from({ length: size }, (_, i) => buildPost(start + i, variation, facts, mode).template));
      expect(run.size).toBe(size);
    }
  });

  it("does not follow a fixed format order from one run to the next", () => {
    const run = (from: number) => Array.from({ length: 10 }, (_, i) => buildPost(from + i, 0, null, "feature").template).join();
    expect(new Set([run(20000), run(20010), run(20020), run(20030)]).size).toBe(4);
  });

  it("ends posts in different ways: questions, save prompts and links", () => {
    const endings = new Set<string>();
    for (let day = 20000; day < 20400; day++) {
      for (const post of [buildPost(day, 0, null, "feature"), buildPost(day, 1, facts, "chart")]) {
        if (!post.thread.length) endings.add(post.tweet.split("\n\n").at(-1) ?? "");
      }
    }
    const all = [...endings];
    expect(all.length).toBeGreaterThan(30);
    expect(all.some((e) => e.endsWith("?") && !e.includes("trenchview.app"))).toBe(true);
    expect(all.some((e) => e.startsWith("save this"))).toBe(true);
    expect(all.some((e) => e.includes("trenchview.app"))).toBe(true);
    // An ending never names a pair other than the one the post is about.
    for (const e of all) for (const tag of e.match(/\$[a-z]+/g) ?? []) expect(["$sol", "$btc"]).toContain(tag);
  });

  it("only uses live-data formats when there are real numbers", () => {
    for (let day = 0; day < 200; day++) expect(buildPost(day, 0, null).topic).not.toBe("live-pair");
  });

  it("is the same for the same day and changes with the variation", () => {
    expect(buildPost(20000, 0, facts)).toEqual(buildPost(20000, 0, facts));
    expect(buildPost(20000, 1, facts).tweet).not.toBe(buildPost(20000, 0, facts).tweet);
  });

  it("writes tiny ratios without exponent notation", () => {
    expect(ratioText(0.00000012345)).toBe("0.0000001235");
    expect(ratioText(23.456789)).toBe("23.46");
  });

  it("reports the 30-day change from the candles", () => {
    const candles: Candle[] = Array.from({ length: 80 }, (_, i) => {
      const close = 100 + i;
      return { time: i * 86_400, open: close - 1, high: close + 1, low: close - 2, close, volume: 1 };
    });
    const f = pairFacts("A", "B", candles)!;
    expect(f.chg30).toBeCloseTo((179 / 149 - 1) * 100, 6);
    expect(pairFacts("A", "B", candles.slice(0, 40))).toBeNull();
  });
});

describe("chart card link", () => {
  it("accepts only an unexpired signature for the exact pair", async () => {
    const sig = await signCard("secret", "solana", "bitcoin", 2000);
    expect(await verifyCard("secret", "solana", "bitcoin", 2000, sig, 1000)).toBe(true);
    expect(await verifyCard("secret", "bitcoin", "solana", 2000, sig, 1000)).toBe(false);
    expect(await verifyCard("secret", "solana", "bitcoin", 2000, sig, 2001)).toBe(false);
    expect(await verifyCard("other", "solana", "bitcoin", 2000, sig, 1000)).toBe(false);
    expect(await verifyCard("", "solana", "bitcoin", 2000, sig, 1000)).toBe(false);
  });
});

describe("pair rotation", () => {
  it("never pairs a token with itself and has nothing to pick from one token", () => {
    for (let day = 0; day < 50; day++) {
      const [a, b] = pickPair(["x", "y", "z"], day, 0)!;
      expect(a).not.toBe(b);
    }
    expect(pickPair(["x"], 1, 0)).toBeNull();
  });
});

describe("chart card image", () => {
  it("is a PNG of the card size", async () => {
    const candles: Candle[] = Array.from({ length: 120 }, (_, i) => {
      const close = 100 + Math.sin(i / 6) * 10 + i / 4;
      return { time: i * 86_400, open: close - 2, high: close + 3, low: close - 4, close, volume: 1 };
    });
    const png = await renderCard(candles, facts);
    expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    const view = new DataView(png.buffer);
    expect(view.getUint32(16)).toBe(CARD_W);
    expect(view.getUint32(20)).toBe(CARD_H);
  });
});
