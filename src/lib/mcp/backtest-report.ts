import type { Candle } from "../indicators";
import { stopAtr, stopLabel } from "../stop-levels";
import { rankCombos, runBacktest, SIGNAL_RULES, type BacktestStats, type Trade } from "../backtest";

const iso = (sec: number) => new Date(sec * 1000).toISOString();

/** Gross profit divided by gross loss over closed and open trades; null with no losing trade. */
export function profitFactor(trades: Pick<Trade, "pct">[]): number | null {
  let gain = 0;
  let loss = 0;
  for (const t of trades) {
    if (t.pct > 0) gain += t.pct;
    else loss -= t.pct;
  }
  return loss > 0 ? gain / loss : null;
}

/** Mean time in a trade, in hours; an open trade is measured to the latest candle. */
export function avgHoldHours(trades: Pick<Trade, "entryTime" | "exitTime">[], lastTime: number): number | null {
  if (!trades.length) return null;
  const total = trades.reduce((sum, t) => sum + ((t.exitTime ?? lastTime) - t.entryTime), 0);
  return total / trades.length / 3600;
}

const statsJson = (s: BacktestStats) => ({
  total_return_pct: s.totalReturn,
  buy_hold_pct: s.buyHold,
  win_rate_pct: s.winRate,
  trades: s.trades,
  max_drawdown_pct: s.maxDrawdown,
  avg_trade_pct: s.avgTrade,
  exposure_pct: s.exposure,
  stopped_out: s.stopped,
  usd_return_pct: s.usdReturn,
  usd_basket_pct: s.usdBasket,
});

/** Runs the chart's backtest engine and shapes the result for an AI agent. */
export function backtestReport(candles: Candle[], keys: string[], trailingStop: boolean | number, rank: boolean) {
  const atr = stopAtr(trailingStop);
  const result = runBacktest(candles, keys, trailingStop);
  const last = candles[candles.length - 1]!;
  const open = result.trades.find((t) => t.exitTime === null) ?? null;
  return {
    rules: keys.map((k) => ({ indicator: k, long_when: SIGNAL_RULES[k] ?? k })),
    trailing_stop: atr > 0,
    trailing_stop_atr: atr,
    trailing_stop_level: stopLabel(atr)?.toLowerCase() ?? "off",
    candles: candles.length,
    from: iso(candles[0]!.time),
    to: iso(last.time),
    stats: {
      ...statsJson(result.stats),
      profit_factor: profitFactor(result.trades),
      avg_hold_hours: avgHoldHours(result.trades, last.time),
    },
    position: {
      state: open ? "long" : result.live.stoppedOut ? "stopped_out" : "flat",
      entry_time: open ? iso(open.entryTime) : null,
      entry_ratio: open ? open.entry : null,
      trailing_stop_ratio: result.live.stop,
    },
    recent_trades: result.trades.slice(-10).map((t) => ({
      entry_time: iso(t.entryTime),
      exit_time: t.exitTime === null ? null : iso(t.exitTime),
      entry_ratio: t.entry,
      exit_ratio: t.exit,
      return_pct: t.pct,
      usd_return_pct: t.usdPct,
      stopped: t.stopped === true,
    })),
    combinations: rank
      ? rankCombos(candles, keys, trailingStop)
          .slice(0, 10)
          .map((row) => ({ indicators: row.keys, ...statsJson(row.stats) }))
      : [],
  };
}
