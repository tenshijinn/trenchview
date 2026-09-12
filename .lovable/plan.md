# Match the supplied TrenchingView landing page

## What will change
- Replace the current landing page with the supplied single-screen composition: coral headline at top-left, live pair statement at bottom-right, and outlined “Discover Trenches” button.
- Use the uploaded six-second token video as a full-screen, muted, looping background with responsive cropping.
- Remove the navigation, feature blocks, steps, footer, and all extra copy not shown in the reference.
- Load CoinGecko’s first and second currently trending assets as the default Token A and Token B in the chart.
- Use the same fetched pair and ratio movement on the landing page, then carry those exact token IDs into `/app` when the visitor clicks through.

## Technical details
- Add a cached trending-pair server function and reuse the existing market-data request queue and stale-data fallback.
- Add validated optional pair parameters to `/app`, while direct visits still fetch the latest pair.
- Store the uploaded MP4 through the project asset service and import its URL from the generated asset pointer.
- Keep the existing chart tools, indicators, themes, and token selectors unchanged.
- Verify desktop and mobile layouts, landing-to-chart pair continuity, playback, and error-free rendering.
