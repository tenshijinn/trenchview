# Backtesting on indicator combos

Add a backtest feature to the chart page so you can see how a set of indicators would have performed on the current token pair and timeframe.

## How it works for you

1. Tick the indicators you want in the existing Indicators menu.
2. Press a new "Backtest" button in the chart toolbar.
3. A panel slides up from the bottom of the chart with the results, computed instantly in your browser from the candles already on screen.

## Signal rules (built in, one per indicator)

Each indicator carries a fixed long/flat rule. Strategy is long when every ticked indicator agrees, flat otherwise. Long-only, full position, entry and exit at the next candle's open.

- EMA 21/55 — long while 21 is above 55
- SMA 200 — long while price is above the line
- Bollinger — long after a close back above the lower band, flat on a close above the upper band
- Supertrend — long while direction is up
- VWAP bands — long while price is above VWAP
- RSI 14 — long above 50
- MACD — long while the histogram is positive
- ADX/DI — long while +DI is above -DI and ADX is above 20
- Support & Resistance and Auto Fibonacci are drawing aids, not signals: they are ignored by the backtest and shown as such.

## What the panel shows

- Headline stats: total return, buy-and-hold return for comparison, win rate, number of trades, max drawdown, average trade.
- Trade list: entry date, exit date, entry/exit ratio, profit % per trade, scrollable.
- Equity curve: small line chart of strategy growth versus buy-and-hold.
- Chart markers: green up arrows on entries, red down arrows on exits, drawn on the main candle series and cleared when the panel closes.

## Combo leaderboard

A "Rank combos" tab tests every subset of the ticked signal indicators (up to 8 signal indicators, so at most 255 subsets) and lists them sorted by total return, showing return, win rate and trade count. Clicking a row applies that combination to the chart and the results tabs.

## Technical notes

- New `src/lib/backtest.ts`: pure functions over `Candle[]` — `signalFor(key, candles): boolean[]` per indicator (reusing `src/lib/indicators.ts`), `runBacktest(candles, keys)` returning `{ trades, equity, stats }`, and `rankCombos(candles, keys)`. Warm-up bars where an indicator is null count as flat.
- New `src/components/BacktestPanel.tsx`: results UI, tabs for Results / Trades / Combos, equity curve rendered as a lightweight inline SVG (no new dependency), styled with existing semantic tokens and the active palette.
- `ChartWorkspace.tsx`: add `backtestOpen` state and a toolbar button next to Indicators; markers applied via `seriesRef.current.setMarkers(...)` and cleared on close; results recomputed with `useMemo` on `[candles, active]`.
- No backend, no new data fetches — everything runs on the candles already loaded.
