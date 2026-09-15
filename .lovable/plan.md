# Subscriptions, wallet payments and signal alerts

Add a $15/month membership to TrenchingView, payable by card or Solana wallet, unlocking the full token list and signal notifications. Free visitors keep a taste of the product: only the top 3 gainers are selectable, the rest of the list is blurred behind an upgrade prompt.

## Accounts

There is no sign-in today, so accounts come first — a subscription needs someone to belong to.

- Sign in with Google or email/password from a new `/auth` page.
- A small account button in the chart page header: sign in, or your plan status and sign out.
- Everything on the landing page and the chart stays visible without an account; only the locked features ask you to sign in.

## Free vs member

| | Free | Member ($15/mo) |
|---|---|---|
| Token A / Token B choices | Top 3 24h gainers | Every token + search |
| Charts, indicators, drawing, backtest | Yes | Yes |
| Signal alerts | No | Yes |

In each dropdown the top 3 gainers stay fully usable. Everything below is blurred but still faintly readable, not clickable, with an "Unlock all tokens — $15/month" button overlaid. Search results are blurred the same way. Shared links (`/app?a=…&b=…`) pointing at locked tokens fall back to the top pair for free users.

## Paying

- **Card** — monthly subscription through Lovable's built-in Stripe payments. A test environment is created first so you can try the flow without real money; taking live payments needs the account claim step afterwards.
- **Solana wallet** — connect Phantom/Solflare, pay $15 in USDC to the project wallet, and that grants a 30-day pass. You are reminded to renew when it expires. Solana passes do not auto-renew.

A single pricing page at `/pricing` offers both, plus an upgrade dialog reachable from every locked surface.

To take wallet payments you will need to tell me the Solana address that should receive funds.

## Signal alerts (members)

A new "Alerts" page lists your alerts and lets you create them for any pair:

- **Indicator signal** — pick a pair, timeframe and indicators; get notified when they agree on a buy or sell.
- **Ratio move** — notify when token A moves more than X% against token B over the chosen window.

Delivery by email, Telegram, or both. Telegram is linked by messaging our bot with a short code shown on the page. A background job checks alerts every few minutes against the price data we already cache, and only fires once per signal (no repeat spam until the condition resets).

Email sending needs an email provider set up, and Telegram needs a bot token from BotFather — I will ask for those at the right moment.

## Technical notes

- Supabase auth (Google + email), `profiles` table plus `subscriptions` table (`user_id`, `source` card|solana, `status`, `current_period_end`, provider refs). A `has_active_subscription(uid)` SQL function is the single gate; RLS on every new table scoped to `auth.uid()`, with GRANTs.
- Stripe via `payments--enable_stripe_payments` (digital/SaaS, seller country needed for tax handling), one $15/mo recurring product, checkout from a server function, webhook at `src/routes/api/public/webhooks/stripe.ts` writing subscription rows.
- Solana: `@solana/web3.js` + wallet-adapter in the browser; a server function verifies the submitted transaction signature on-chain (recipient, USDC mint, amount, recency, unused before) then writes a 30-day `solana` subscription row. Signature stored unique to prevent replay.
- Entitlement resolved server-side in a `getEntitlement` server function; the client uses it only for presentation. Full token list also enforced server-side: `getMarketTokens` returns the top 3 for anonymous/free callers plus a blurred-preview payload (symbols only), full list for members. `searchTokens` gated the same way.
- `alerts` table (pair, timeframe, type, config jsonb, channels, last_fired_at, last_state) and `alert_deliveries`. A pg_cron job hits `src/routes/api/public/cron/run-alerts.ts` (shared-secret header) which evaluates alerts with existing `signalFor` / `runBacktest` helpers against cached `market_series`, then sends email and Telegram messages.
- Telegram: bot token secret, `telegram_links` table with one-time codes, webhook route for `/start <code>`.
- New routes: `/auth`, `/pricing`, `/_authenticated/alerts`, `/_authenticated/account`.

## Build order

1. Auth + profiles + account menu.
2. Subscription schema and entitlement gate; blur/lock the token dropdowns.
3. Stripe monthly checkout + webhook.
4. Solana wallet payment + on-chain verification.
5. Alerts page, storage and evaluation job.
6. Email and Telegram delivery.
