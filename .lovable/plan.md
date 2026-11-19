# TrenchView Docs page (/docs)

A GitBook-style documentation section with a left sidebar, readable centre content, an "On this page" list on the right, and a dark/light toggle (same themes as the chart page).

## Layout
- Top bar: TrenchView logo, search box (filters sidebar pages), theme toggle, "Launch Charts" button.
- Left sidebar: grouped page list; collapses into a menu on phones.
- Centre: article with headings, tips/notes callouts, tables, Previous/Next links at the bottom.
- Right: in-page heading links (desktop only).

## Pages (each its own link, e.g. /docs/backtesting)
Getting started
- Welcome / About TrenchView: what relative-strength (A priced in B) charting is and why it beats comparing against USD, stables, ETH or SOL.
- How it works: ratio candles, 24h top gainers ranking, cached market data.
- Quick start: open a chart, pick Token A and B, read "$A is up X% against $B".

Using the chart
- Picking tokens and timeframes (timeframe dropdown, reset zoom, history limits for young tokens).
- Indicators (EMA, RSI, Supertrend, VWAP bands, Bollinger, etc. — what each shows).
- Drawing tools and chart colours / dark-light mode.
- Watchlist (members, up to 50 pairs).

Strategies
- Backtesting indicator combos: rules per indicator, results, ranking, See Backtest.
- Stop Loss and Take Profit (1× ATR, 1:1).

Alerts
- Creating signal alerts; email and Telegram delivery; Telegram bot commands.

AI assistants
- Connecting Claude, ChatGPT, Hermes via the TrenchView connector; available tools.

Membership
- Free vs Member ($15/month), card or Solana USDC, referral code CryptoCoinCollectors2026 (30-day trial, then 10% off), managing/cancelling billing.

Help
- FAQ and contact/socials.

## Site wiring
- Home page "DOCS" and "Read the docs" links point to /docs.
- Docs pages added to the sitemap; each page gets its own title/description for search and sharing.

## Technical details
- Routes: `src/routes/docs.tsx` (layout with sidebar + Outlet), `docs.index.tsx`, `docs.$slug.tsx`; content kept in `src/lib/docs-content.tsx` as an ordered list of {slug, title, section, body}.
- Theme toggle reuses the existing `.light` class on <html> and localStorage key used by /app.
- Unknown slug → notFound. Semantic tokens only.
