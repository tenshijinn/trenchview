import { describe, expect, it } from "vitest";
import { SOCIAL_SLOTS, socialSlotAt } from "./schedule";
import { buildPost, type PairFacts } from "./post";
import { openPreparation, sealPreparation } from "./preparation-crypto";

const facts: PairFacts = {
  a: "SOL", b: "BTC", candles: 365, asOf: 1_800_000_000, ratioThen: 1, ratioNow: 2,
  chg30: 100, strategyReturn: 20, buyHold: 15, trades: 10, stopped: 8, winRate: 50, inTrade: true,
};

describe("twice-daily private social preparations", () => {
  it("prepares the feature slot at 12:50 UTC for the 13:00 pull", () => {
    expect(SOCIAL_SLOTS[0]).toEqual({ slot: "feature", hour: 12, minute: 50, variation: 0 });
    expect(socialSlotAt(new Date("2026-12-05T12:49:59Z"))).toEqual({ date: "2026-12-04", slot: "chart" });
    expect(socialSlotAt(new Date("2026-12-05T12:50:00Z"))).toEqual({ date: "2026-12-05", slot: "feature" });
    expect(socialSlotAt(new Date("2026-12-05T13:00:00Z"))).toEqual({ date: "2026-12-05", slot: "feature" });
  });
  it("prepares the chart slot at 17:50 UTC for the 18:00 pull", () => {
    expect(SOCIAL_SLOTS[1]).toEqual({ slot: "chart", hour: 17, minute: 50, variation: 1 });
    expect(socialSlotAt(new Date("2026-12-05T17:49:59Z"))).toEqual({ date: "2026-12-05", slot: "feature" });
    expect(socialSlotAt(new Date("2026-12-05T17:50:00Z"))).toEqual({ date: "2026-12-05", slot: "chart" });
    expect(socialSlotAt(new Date("2026-12-05T18:00:00Z"))).toEqual({ date: "2026-12-05", slot: "chart" });
    expect(socialSlotAt(new Date("2026-12-06T00:00:00Z"))).toEqual({ date: "2026-12-05", slot: "chart" });
  });
  it("alternates feature and chart posts rather than two charts", () => {
    for (let day = 20000; day < 20200; day++) {
      expect(buildPost(day, 0, facts, "feature").topic).not.toBe("live-pair");
      expect(buildPost(day, 1, facts, "chart").topic).toBe("live-pair");
    }
  });
  it("refuses a chart slot without real data rather than substituting a feature", () => {
    expect(() => buildPost(20000, 1, null, "chart")).toThrow("No template produced a post.");
  });
  it("rotates feature topics on consecutive days", () => {
    expect(buildPost(20000, 0, null, "feature").topic).not.toBe(buildPost(20001, 0, null, "feature").topic);
  });
  it("does not expose private post text or links through cached ciphertext", async () => {
    const payload = { tweet: "private lowercase post", media_url: "https://trenchview.app/private-signed-link" };
    const sealed = await sealPreparation("test secret", "2026-12-05|feature", payload);
    expect(sealed).not.toContain(payload.tweet);
    expect(sealed).not.toContain(payload.media_url);
    expect(await openPreparation("test secret", "2026-12-05|feature", sealed)).toEqual(payload);
    await expect(openPreparation("wrong secret", "2026-12-05|feature", sealed)).rejects.toThrow();
    await expect(openPreparation("test secret", "2026-12-05|chart", sealed)).rejects.toThrow();
  });
});