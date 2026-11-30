import { expect, test } from "vitest";
import { mapLimit, uniqueSeriesKeys } from "./alert-series";

test("many alerts on the same pair fetch each token once", () => {
  const alerts = Array.from({ length: 500 }, () => ({ token_a: "solana", token_b: "ethereum", timeframe: "15m" }));
  expect(uniqueSeriesKeys(alerts)).toEqual([
    { tokenId: "solana", days: "1" },
    { tokenId: "ethereum", days: "1" },
  ]);
});

test("5m and 15m alerts share one history; longer timeframes get their own, after the short ones", () => {
  const keys = uniqueSeriesKeys([
    { token_a: "bitcoin", token_b: "ethereum", timeframe: "1d" },
    { token_a: "bitcoin", token_b: "solana", timeframe: "5m" },
    { token_a: "solana", token_b: "bitcoin", timeframe: "15m" },
  ]);
  expect(keys).toEqual([
    { tokenId: "bitcoin", days: "1" },
    { tokenId: "solana", days: "1" },
    { tokenId: "bitcoin", days: "365" },
    { tokenId: "ethereum", days: "365" },
  ]);
});

test("mapLimit never runs more than the limit at once and visits every item", async () => {
  let active = 0, peak = 0;
  const done: number[] = [];
  await mapLimit([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
    active += 1; peak = Math.max(peak, active);
    await new Promise((r) => setTimeout(r, 5));
    active -= 1; done.push(n);
  });
  expect(peak).toBe(3);
  expect(done.sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
});
