# Referral code + rename to TrenchView

Two changes: a referral code at checkout that gives 30 free days and then 10% off, and renaming the site to TrenchView.

## Referral code at checkout

On the pricing page, under the card payment option, add a small "Have a referral code?" field with an Apply button.

- Entering `CryptoCoinCollectors2026` (case-insensitive) shows a green confirmation: "30 days free, then 10% off every month."
- A wrong code shows "That code isn't valid."
- Once applied, starting card checkout creates the subscription with a 30-day free trial and a permanent 10% discount on every payment after it.
- During the trial the account is a full member: all tokens, search, alerts and AI assistant access.
- Nothing is charged until day 31, and the member's pricing page shows "Free trial — first payment on <date>".
- The code only affects card checkout. Wallet (USDC) payments stay as they are.

## Rename to TrenchView

Replace every visible "TrenchorsView"/"TrenchingView" with "TrenchView" across:

- Page titles, descriptions and social preview text on home, chart, pricing, alerts and the AI approval screen.
- The AI connection popup, alert emails and Telegram messages, and the chart page copy.
- Footer credit line and README.

Two things I cannot change automatically, so tell me how you want to handle them:

- The uploaded logo images have the old name drawn into them (chart header, home page, chart watermark). Upload new TrenchView versions and I'll swap them in.
- The alert sender address is still on the old verified email domain. It keeps working; changing it needs a new verified domain.

The AI connector's internal identifier stays unchanged so already-connected assistants keep working; only its display name becomes TrenchView.

## Technical notes

- `createCheckoutSession` takes an optional `referralCode`. Server-side it compares against `REFERRAL_CODE` (falling back to the literal `CryptoCoinCollectors2026`), then resolves — creating on first use — a Stripe coupon (`percent_off: 10`, `duration: forever`) and a promotion code with that code string, and passes `discounts: [{ promotion_code }]` plus `subscription_data.trial_period_days: 30`. Invalid codes are ignored server-side rather than trusted from the client.
- If `discounts` conflicts with `managed_payments` on the session, fall back to attaching the coupon to the subscription via `subscription_data.discounts`.
- A `validateReferralCode` server function backs the Apply button so the code list never ships to the browser.
- Entitlement already accepts `trialing`, and the webhook already handles subscription create/update, so trials flow through with no schema change.

## Validation

Typecheck, then drive the pricing page in a browser: apply the code, confirm the trial line appears, and complete a test card checkout to confirm the subscription starts as a trial with the discount attached.
