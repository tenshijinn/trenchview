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

- Community calls preserve exact token IDs and cashtags; never normalize wrapped/synthetic tickers, because their price feeds are independent.
- X actions use per-user App User Connector credentials, encrypted in server-only storage, because posting must use the caller's own X account.
- Persist verified X publication timestamps and preceding five-minute price samples; never invent an entry quote when fine-grained history is missing.
- Chart sharing captures the rendered chart and expanded call overlays in the browser, because native server image tools are unavailable.
- Load the global Community feed separately from pair-specific overlays; its visibility switch controls chart overlays only, and call PnL always uses the recorded A/B ratio.

- Keep chart posting and existing-post import in the tabbed share dialog; the Community dock is a feed and overlay visibility control, so posting forms do not consume its height.
- Verify imported posts through public X oEmbed and Snowflake timestamps, without paid API reads; use a namespaced lowercase handle when no previously known numeric author ID exists, since embeds omit account IDs.
- Resolve missing call assets by exact CoinGecko ID and cache them unranked without overwriting existing ranks, so searched pairs can be pinned without merging synthetic assets.
- Validate the exact requested slug in backup history mapping and the numeric asset ID in historical responses before caching, so provider defaults cannot contaminate another asset's chart or call returns.
- Position chart call cards opposite their candle's vertical half and connect to the actual candle wick; use shared pane-coordinate geometry so panning, resizing and chart capture keep the call anchored.

- Chart price history tries Binance (USDT pair, verified against an exact-asset reference price) first, then CoinGecko, then CoinMarketCap, because Binance gives deeper fine-grained candles and tickers collide across coins.
