# Rank by 24h gainers + cache price data in our own backend

## 1. Dropdown ranking

Today the dropdown is filled from CoinGecko's "trending" feed, which is a popularity/search ranking — that's why coins with negative 24h moves appear at the top.

Change it to a real 24h performance ranking:

- Pull the top ~500 coins by market cap, then sort by 24h change, highest first.
- Filter out noise before ranking: minimum 24h volume and market cap thresholds, plus the existing "hide stablecoins & bridged/wrapped" rule.
- The dropdown shows "Top 24h gainers" first (green, descending), then the rest of the market below, with search unchanged.
- Token A and Token B auto-load the #1 and #2 gainers on first visit instead of the trending pair. The landing page headline uses the same pair so both stay in sync.

## 2. Cache prices in our own backend

Add Lovable Cloud (our built-in backend) and store market data there so the app reads from us, not CoinGecko, on every page load or timeframe switch.

What gets stored:
- The ranked token list (symbol, name, icon, 24h change, volume, market cap).
- Price history per token per timeframe, so a ratio chart is assembled from stored rows.

How it refreshes:
- A request reads stored data first and returns it immediately when it is fresh (token list ~5 min, intraday timeframes ~2 min, daily/weekly ~30 min).
- When stored data is stale, one refresh runs in the background and writes the update; users still get the last good data instantly instead of an error.
- Only one refresh per token/timeframe can run at a time, so repeated visits never multiply upstream calls.
- If CoinGecko is rate limited, we keep serving the stored copy — no blank chart.

Result: after the first load, opening the site, flipping timeframes, or switching tokens is served from our own data, and rate limiting stops being visible to users.

## Technical notes

- New tables: `tokens` (id, symbol, name, image, chg_24h, volume, market_cap, updated_at) and `price_points` (token_id, timeframe, ts, price, volume) with a unique key on (token_id, timeframe, ts); public read policies, writes via service role only.
- Server functions `getRankedTokens` and `getRatioCandles` read from the database, checking `updated_at` for freshness; refresh path calls CoinGecko and upserts. Existing in-memory cache/queue in `src/lib/market.functions.ts` stays as a second layer in front of the upstream fetch.
- Candle building (`buildRatio`) keeps working, but its inputs come from stored price points instead of a live fetch.
- `getTrendingList` is replaced by the gainers query; `ChartWorkspace` hydration and the landing pair both switch to it.
