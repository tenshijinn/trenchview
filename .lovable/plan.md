# Subscriptions, wallet payments and signal alerts

Add a $15/month membership to TrenchingView, payable by card or Solana wallet, unlocking the full token list and signal notifications. Free visitors keep a taste of the product: only the top 3 gainers are selectable, the rest of the list is blurred behind an upgrade prompt.

Everything stays lean: one page for plans and checkout, one simple sign-in, no extra dashboards.

## Sign in (kept minimal)

There is no sign-in today, so accounts come first — a subscription needs someone to belong to.

- One small dialog, opened from a single "Sign in" button in the chart header. Google one-click, or email + password. No separate signup page, no profile page.
- Once signed in that button becomes your email initial with a tiny menu: plan status, manage alerts, sign out.
- Landing page and charts stay fully visible without an account; only the locked pieces prompt you.

## Free vs member

| | Free | Member ($15/mo) |
|---|---|---|
| Token A / Token B choices | Top 3 24h gainers | Every token + search |
| Charts, indicators, drawing, backtest | Yes | Yes |
| Signal alerts | No | Yes |

In each dropdown the top 3 gainers stay fully usable. Everything below is blurred but still faintly readable, not clickable, with an "Unlock all tokens — $15/month" button overlaid. Search results are blurred the same way. Shared links (`/app?a=…&b=…`) pointing at locked tokens fall back to the top pair for free users.

## One-page checkout (`/pricing`)

A single page, no steps, no second screen:

1. Short headline and the free-vs-member comparison table above.
2. Two payment buttons side by side:
   - **Card — $15/month**: opens the hosted card checkout in a new tab and returns you to the page; the page flips to "Member" the moment payment confirms.
   - **Solana wallet — $15 in USDC**: connect Phantom/Solflare inline, approve one transfer, the page verifies it and flips to "Member". This buys a 30-day pass and does not auto-renew; you are reminded near expiry.
3. If you are not signed in, clicking either button shows the same small sign-in dialog inline, then continues straight to payment.

The upgrade prompt on the blurred dropdown links here. Nothing else is added to the nav.

To take wallet payments you will need to tell me the Solana address that should receive funds.

## Signal alerts (members)

One simple page listing your alerts with a single "New alert" form:

- **Indicator signal** — pick a pair, timeframe and indicators; get notified when they agree on a buy or sell.
- **Ratio move** — notify when token A moves more than X% against token B over the chosen window.

Delivery by email, Telegram, or both. Telegram is linked by messaging our bot with a short code shown on the page. A background job checks alerts every few minutes against the price data we already cache, and only fires once per signal (no repeat spam until the condition resets).

Email sending needs an email provider set up, and Telegram needs a bot token from BotFather — I will ask for those at the right moment.

## Technical notes

- Supabase auth (Google + email/password) driven from one `<AuthDialog>` component; no `/auth` route, no profiles table (email on `auth.users` is enough). `useAuth` hook wraps `onAuthStateChange`.
- `subscriptions` table (`user_id`, `source` card|solana, `status`, `current_period_end`, provider refs, unique solana tx signature). A `has_active_subscription(uid)` SQL function is the single gate; RLS scoped to `auth.uid()` with GRANTs; writes only via service role.
- Stripe via `payments--enable_stripe_payments` (digital/SaaS; seller country needed for tax handling), one $15/mo recurring product, checkout session from a server function, webhook at `src/routes/api/public/webhooks/stripe.ts` writing subscription rows. `/pricing` polls entitlement on window focus to flip state.
- Solana: `@solana/web3.js` + wallet-adapter, loaded client-only. A server function verifies the submitted signature on-chain (recipient, USDC mint, amount, recency, not previously used) then writes a 30-day `solana` row.
- Entitlement resolved server-side via `getEntitlement`; the client uses it for presentation only. `getMarketTokens` returns the top 3 plus a symbols-only blurred preview for anonymous/free callers and the full list for members; `searchTokens` gated the same way.
- `alerts` table (pair, timeframe, type, config jsonb, channels, last_fired_at, last_state) and `alert_deliveries`. pg_cron hits `src/routes/api/public/cron/run-alerts.ts` (shared-secret header), which evaluates alerts with the existing `signalFor` / `runBacktest` helpers against cached `market_series`, then sends email and Telegram messages.
- Telegram: bot token secret, `telegram_links` table with one-time codes, webhook route for `/start <code>`.
- New routes: `/pricing`, `/_authenticated/alerts`. That is all.

## Build order

1. Sign-in dialog + auth hook + header account button.
2. Subscription schema and entitlement gate; blur/lock the token dropdowns.
3. `/pricing` one-page checkout with Stripe monthly.
4. Solana wallet payment + on-chain verification on the same page.
5. Alerts page, storage and evaluation job.
6. Email and Telegram delivery.
