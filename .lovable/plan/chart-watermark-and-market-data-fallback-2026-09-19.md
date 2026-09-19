# Chart watermark and market-data fallback

## What will change

- Place the supplied TrenchorsView logo behind the candlesticks, centred in the main chart at 33% opacity.
- Automatically use the dark-mode logo on dark charts and the light-mode logo on light charts.
- Keep the watermark non-interactive and beneath drawing tools, indicators, loading messages, and chart controls.
- Add CoinMarketCap as a server-side fallback when CoinGecko cannot refresh the token ranking or a token's price history.
- Merge fallback results by canonical token identity, then by normalized symbol and name, so the same asset is never stored or shown twice.
- Preserve existing cached backend data first: visitors continue receiving the last stored chart while either provider is temporarily unavailable.

## Technical details

- Upload the two supplied logos through the app asset flow and render the selected image as an absolute chart background layer.
- Introduce provider-neutral normalized market and history records in `market.functions.ts`.
- Keep CoinGecko as primary. Only call CoinMarketCap after CoinGecko exhausts its retries.
- Resolve CoinMarketCap assets against existing stored tokens before inserting any new token; deduplicate merged pages and providers before upsert.
- Keep all provider credentials server-only. CoinMarketCap requires a private API key, which will be requested securely after the code path is ready.
- Update the visible chart failure message so it does not incorrectly blame only CoinGecko.

## Validation

- Verify dark and light chart modes show the correct centred watermark without blocking chart interaction.
- Verify desktop and mobile layouts.
- Run the focused typecheck and exercise the chart using cached/primary data; the CoinMarketCap live fallback is verified after its key is added.
