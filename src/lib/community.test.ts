import { expect, test } from "vitest";
import { containsPair, tweetIdFromUrl, candleTimeForPost, callReturn, priorPrice, callPriceWindow, callsForChart, type ChartCall } from "./community";

test("both exact cashtags are mandatory", () => {
  expect(containsPair("omg $AMD is going crazy but $TSLA wins this season", "AMD", "TSLA")).toBe(true);
  expect(containsPair("$AMD is going crazy", "AMD", "TSLA")).toBe(false);
});
test("wrapped assets and suffixes never merge with originals", () => {
  expect(containsPair("$xTSLA vs $AMD", "TSLA", "AMD")).toBe(false);
  expect(containsPair("$TSLA.SOL vs $AMD", "TSLA", "AMD")).toBe(false);
  expect(containsPair("$xtsla vs $amd", "XTSLA", "AMD")).toBe(true);
});
test("12:24 on 18 Dec 2025 maps to 12:20 on the shortest 5m candle", () => {
  const time = Date.parse("2025-12-18T12:24:00Z") / 1000;
  expect(candleTimeForPost(time, 300)).toBe(Date.parse("2025-12-18T12:20:00Z") / 1000);
  expect(candleTimeForPost(time, 86400)).toBe(Date.parse("2025-12-18T00:00:00Z") / 1000);
});
test("PnL always tracks the recorded A/B ratio: up is positive, down is negative", () => {
  expect(callReturn(2, 3)).toBe(50);
  expect(callReturn(2, 1)).toBe(-50);
  expect(callReturn(null, 3)).toBeNull();
});
test("community overlays only show the exact loaded pair, with own posts when hidden", () => {
  const base: ChartCall = { id: "1", user_id: "me", tweet_id: "1", tweet_url: "https://x.com/me/status/1", author_id: "1", author_handle: "me", text: "$xTSLA $AMD", posted_at: "2026-11-21T12:24:00Z", token_a: "xtsla", token_b: "amd", symbol_a: "xTSLA", symbol_b: "AMD", ratio_at_call: 2, price_sample_at: null, backing_b: true };
  const calls = [base, { ...base, id: "2", user_id: "other" }, { ...base, id: "3", token_a: "tsla" }, { ...base, id: "4", token_a: "amd", token_b: "xtsla" }];
  expect(callsForChart(calls, "xtsla", "amd", "me", false).map(c => c.id)).toEqual(["1"]);
  expect(callsForChart(calls, "xtsla", "amd", "me", true).map(c => c.id)).toEqual(["1", "2"]);
});
test("entry quotes never use future or coarse historical samples", () => {
  expect(priorPrice([[1_000, 2], [400_000, 3]], 200_000)).toEqual([1_000, 2]);
  expect(priorPrice([[400_000, 3]], 200_000)).toBeNull();
  expect(priorPrice([[1_000, 2]], 400_000)).toBeNull();
});
test("entry quotes are requested in a short window so samples stay 5-minute", () => {
  const at = Date.parse("2026-12-02T19:47:36.320Z");
  const past = callPriceWindow(at, at + 86_400_000);
  expect(past.to - past.from).toBe(3 * 3600);
  expect(past.from * 1000).toBeLessThanOrEqual(at - 300_000);
  expect(past.to * 1000).toBeGreaterThan(at);
  expect(past.settled).toBe(true);
  const fresh = callPriceWindow(at, at + 60_000);
  expect(fresh.to).toBe(Math.floor((at + 60_000) / 1000));
  expect(fresh.settled).toBe(false);
});
test("post URLs cannot redirect verification to an arbitrary host", () => {
  expect(tweetIdFromUrl("https://x.com/trader/status/12345")).toBe("12345");
  expect(() => tweetIdFromUrl("https://x.com.evil.example/trader/status/12345")).toThrow();
});