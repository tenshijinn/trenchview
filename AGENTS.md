<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep the chart swap UI in ChartSwapCard; route estimates come from each route's own quote (Jupiter, Raydium) for the exact mint pair, never chart ratios. Anchor its right edge using the chart’s measured price-scale width and adapt its spacing to the measured chart pane; on short panes float the card within viewport edges with a close control rather than scroll or clip, because panels resize the chart.
- Verify swaps on pair selection, not card opening; gate rendering with exact-pair results via swap-visibility so stale results cannot expose another pair's controls.
- Swap routes are config-driven in `swap-routes.ts` (auto-pick = most output, ties prefer the prepared Blink even without a detected wallet). Blink gestures open the exact-pair/amount Action through `blinkUrl` externally on desktop/mobile; `solana-wallet.ts` provides passive name/icon hints only and exposes no connection/signing methods, because TrenchView must never request wallet access. DEX routes open exact mints; resolve mints by exact CoinGecko ID, never ticker.

- Community calls preserve exact token IDs and cashtags; never normalize wrapped/synthetic tickers, because their price feeds are independent.
- X actions use per-user App User Connector credentials, encrypted in server-only storage, because posting must use the caller's own X account.
- Persist verified X publication timestamps and preceding five-minute price samples; never invent an entry quote when fine-grained history is missing. Request call entry quotes in the short `callPriceWindow` range, because CoinGecko downsamples day-long ranges to hourly.
- Chart sharing captures the rendered chart and expanded call overlays in the browser, because native server image tools are unavailable.
- Load the global Community feed separately from pair-specific overlays; its visibility switch controls chart overlays only, and call PnL always uses the recorded A/B ratio.

- Keep chart posting and existing-post import in the tabbed share dialog; the Community dock is a feed and overlay visibility control, so posting forms do not consume its height.
- Verify imported posts through public X oEmbed and Snowflake timestamps, without paid API reads; use a namespaced lowercase handle when no previously known numeric author ID exists, since embeds omit account IDs.
- Resolve missing call assets by exact CoinGecko ID and cache them unranked without overwriting existing ranks, so searched pairs can be pinned without merging synthetic assets.
- Token discovery uses exact CoinGecko IDs plus namespaced Hyperliquid instrument IDs; never overwrite provider IDs by matching symbol/name, because synthetic assets and exchange products are independent.
- Position chart call cards opposite their candle's vertical half and connect to the actual candle wick; use shared pane-coordinate geometry so panning, resizing and chart capture keep the call anchored.

- Chart price history tries Binance, Hyperliquid spot, then CoinGecko for CG assets, requiring an exact-asset reference price for exchange fallbacks; native Hyperliquid spot/perp/HIP-3 instruments use their own exact markets, because tickers and derivatives must not be merged.
- Store candle caches under source-qualified `feed-v2:<source>:<days>` keys in market_series and read these keys in charts, MCP and alerts; this retains source provenance without changing the schema and bypasses legacy contaminated/empty histories.
- Carry aligned underlying USD closes on ratio candles and compute USD Anchor as a fixed-unit, initially equal-weighted basket from the first shared close; this avoids additional feeds, future quotes and misleading raw-price averaging.
- Backtest USD figures compound Token A's candle-close USD quotes per trade (previous close for next-open fills, the bar's own close for stop/take-profit) and report null when a quote is missing; USD Anchor's long signal reuses the chart's candle state, so results and candle colours cannot disagree.
- Restore browser-wide indicator preferences after mount and gate writes until restoration completes; this preserves the last selection across visits and pairs without overwriting it during hydration.
- Backtest trades record their trailing-stop path (ratchet-only, from candle closes, effective next candle) and the chart draws it on the shared canvas by candle index; this keeps the line faithful to executed trades and aligned during zoom, pan and capture without a series per trade. There is no take profit.
- Shared market-feed helpers (CoinGecko client, DB clients, series load/refresh) live in `market-feed.server.ts`; the alert job loads each unique token/window once through `loadSeries` with a time budget and bounded concurrency, so cost scales with unique tokens, not alerts or users, and alerts never depend on a chart being open.
- Asset-status indicators require explicit provider metadata matched by exact instrument ID; never infer unavailable/delisted status from missing token-cache rows. Retain delisted Hyperliquid entries for saved-pair status and history but exclude them from discovery, because cache absence and same-symbol markets do not prove trading stopped.
- Legacy saved-asset status exceptions use explicit ID-keyed evidence only, require every listed provider instrument to confirm delisting, and never remap saved IDs or price feeds; this labels legacy USBOND without merging independent markets or mislabelling active assets.
- Indicator alerts use kind `signals` with `config.signals`/`config.trailingStop`, evaluated by `alert-signal.ts` on the backtest engine; legacy single-indicator kinds stay readable and allowed in the DB check, because the published site shares the database until the next publish and alert results must match the chart's backtest.
- The chart's Add alert dialog (`AddAlertDialog.tsx`) snapshots pair, timeframe, signal indicators and trailing stop from chart state when it opens and saves through `createAlert`; the chart's own tokens are always selectable by exact ID, so off-list pairs are never remapped.
- The MCP `backtest_strategy` tool shapes results in `src/lib/mcp/backtest-report.ts` from the chart's `runBacktest`/`rankCombos` and reads cached `market_series` with the anon client only; agent backtests must match the chart and MCP tools never use privileged keys.
- Scheduled social preparations use an AES-GCM encrypted envelope bound to date/slot and deny all anon/authenticated table access; authenticated cron writes and owner-verified social MCP reads use the generated privileged client server-side, as a narrow exception to public-market MCP's anon-only rule, because private preparations must not be publicly readable even as ciphertext. Default pulls select the latest due UTC slot; explicit generation arguments preserve on-demand alternatives.
- Social post formats and endings are chosen by seeded hashes in `buildPost` (`formatOrder` reshuffles each run of formats; each template lists its own endings), never `Math.random`, because a slot's post must be reproducible and no format may repeat twice in a row.
- Feature templates receive no pair facts or appended market proof, because static screenshots may show a different pair; only live-chart templates use the quoted pair facts.
- The social screenshot gallery loads the shared screenshot pointers through an authenticated, server-verified owner-only function, because reviewing the private social collection must not expose the feed or duplicate its asset list.
- The chart page is a fixed `h-dvh` column with no page scroll; the backtest card is an in-flow bottom panel that shrinks the chart, and the drawing canvas redraws from a ResizeObserver on the chart pane, because panel changes resize the pane without a window resize.
- Removed CoinGecko listings are detected by an explicit 404 and relinked through `feed-relink*.ts`: a successor is offered only when its daily prices match the removed ID's stored `market_series` history (`priceMatch`), and only the signed-in user's confirmation rewrites their own watchlist/alert rows; never relink by ticker or name, because tickers are shared by unrelated assets. Add `coinGeckoId` aliases only after the same price check.
- On phones the chart toolbar becomes a five-tile dock with floating sheets, driven by `sheet` state in ChartWorkspace; the Pair sheet restyles the single desktop picker group with `max-sm:` classes (`sm:contents`) instead of mounting second pickers, so picker state is never duplicated. Sheets must not use transforms or backdrop filters, because picker popovers inside them are `fixed` on phones.
