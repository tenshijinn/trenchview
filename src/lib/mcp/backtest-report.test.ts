import { expect, test } from "vitest";
import { avgHoldHours, backtestReport, profitFactor } from "./backtest-report";
import { runBacktest } from "../backtest";

test("profit factor is gross gains over gross losses, null without a loss", () => {
  expect(profitFactor([{ pct: 10 }, { pct: 20 }, { pct: -15 }])).toBe(2);
  expect(profitFactor([{ pct: 10 }])).toBeNull();
});

test("average hold counts an open trade up to the latest candle", () => {
  const trades = [
    { entryTime: 0, exitTime: 7200 },
    { entryTime: 10800, exitTime: null },
  ];
  expect(avgHoldHours(trades, 25200)).toBe(3);
  expect(avgHoldHours([], 25200)).toBeNull();
});

test("report matches the chart's backtest engine for the same candles", () => {
  const candles = Array.from({ length: 300 }, (_, i) => {
    const close = 100 + 30 * Math.sin(i / 12) + i * 0.1;
    return { time: i * 86400, open: close - 1, high: close + 2, low: close - 2, close, volume: 1 };
  });
  const engine = runBacktest(candles, ["rsi", "macd"], true);
  const report = backtestReport(candles, ["rsi", "macd"], true, true);
  expect(engine.stats.trades).toBeGreaterThan(0);
  expect(report.stats.total_return_pct).toBe(engine.stats.totalReturn);
  expect(report.stats.trades).toBe(engine.stats.trades);
  expect(report.stats.stopped_out).toBe(engine.stats.stopped);
  // Two indicators give three subsets: each alone and both together.
  expect(report.combinations).toHaveLength(3);
  expect(backtestReport(candles, ["rsi"], false, false).combinations).toHaveLength(0);
});
