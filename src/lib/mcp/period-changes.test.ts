import { expect, test } from "vitest";
import { changeOver, windowSummary } from "./period-changes";

const hourly = (closes: number[]) => closes.map((close, i) => ({ time: i * 3600, close }));

test("change over a period compares the latest close with the close that long ago", () => {
  const candles = hourly([100, 110, 120, 150]);
  expect(changeOver(candles, 3600)).toBeCloseTo(25);
  expect(changeOver(candles, 3 * 3600)).toBeCloseTo(50);
});

test("a period longer than the available history reports no figure", () => {
  expect(changeOver(hourly([100, 110, 120]), 24 * 3600)).toBeNull();
  expect(changeOver(hourly([100]), 3600)).toBeNull();
});

test("history starting a few minutes short of the period still counts", () => {
  // 24h look-back, history begins 30 minutes late.
  const candles = [{ time: 1800, close: 200 }, { time: 40000, close: 210 }, { time: 86400, close: 220 }];
  expect(changeOver(candles, 86400)).toBeCloseTo(10);
});

test("window summary reports the extremes and the first-to-last move", () => {
  const s = windowSummary([
    { high: 12, low: 9, close: 10 },
    { high: 15, low: 8, close: 11 },
    { high: 13, low: 10, close: 12 },
  ]);
  expect(s).toEqual({ high: 15, low: 8, change_pct: 20 });
});
