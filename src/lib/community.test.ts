import { expect, test } from "vitest";
import { containsPair, tweetIdFromUrl, candleTimeForPost, callReturn, priorPrice } from "./community";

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
test("relative call returns support either backed asset", () => {
  expect(callReturn(2, 3)).toBe(50);
  expect(callReturn(2, 1, true)).toBe(100);
  expect(callReturn(null, 3)).toBeNull();
});
test("entry quotes never use future or coarse historical samples", () => {
  expect(priorPrice([[1_000, 2], [400_000, 3]], 200_000)).toEqual([1_000, 2]);
  expect(priorPrice([[400_000, 3]], 200_000)).toBeNull();
  expect(priorPrice([[1_000, 2]], 400_000)).toBeNull();
});
test("post URLs cannot redirect verification to an arbitrary host", () => {
  expect(tweetIdFromUrl("https://x.com/trader/status/12345")).toBe("12345");
  expect(() => tweetIdFromUrl("https://x.com.evil.example/trader/status/12345")).toThrow();
});