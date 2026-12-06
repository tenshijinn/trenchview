import { expect, test } from "vitest";
import { dailyOpens, priceMatch } from "./feed-relink";

const DAY = 86_400_000;
const series = (days: number, price: (i: number) => number, offset = 0): [number, number][] =>
  Array.from({ length: days }, (_, i) => [i * DAY + offset, price(i)]);

test("a relisted asset is recognised by matching daily prices", () => {
  const old = dailyOpens(series(120, i => 0.01 * (1 + i / 10)));
  const relisted = dailyOpens(series(120, i => 0.01 * (1 + i / 10) * (i % 7 === 0 ? 1.03 : 1.001)));
  expect(priceMatch(old, relisted)).toEqual({ days: 120, ok: true });
});

test("a different asset with the same ticker is never offered", () => {
  const old = dailyOpens(series(120, i => 0.01 * (1 + i / 10)));
  const other = dailyOpens(series(120, i => 0.01 * (1 + i / 10) * 1.4));
  expect(priceMatch(old, other).ok).toBe(false);
  const drifting = dailyOpens(series(120, i => 0.01 * (1 + i / 10) * (i % 5 === 0 ? 1.5 : 1)));
  expect(priceMatch(old, drifting).ok).toBe(false);
});

test("too little shared history is not proof", () => {
  const old = dailyOpens(series(29, () => 1));
  expect(priceMatch(old, dailyOpens(series(29, () => 1)))).toEqual({ days: 29, ok: false });
});

test("intraday history is compared at each day's first quote", () => {
  const intraday = dailyOpens([[DAY + 300_000, 5], [DAY + 60_000, 2], [DAY + 80_000_000, 9], [2 * DAY, 3], [3 * DAY, Number.NaN]]);
  expect([...intraday]).toEqual([[1, 2], [2, 3]]);
});
