# Make alerts visible, testable, and give the bot a real conversation

## What I checked (it is running)

The background checker is alive: it has run every 5 minutes all afternoon, the
last run answered "checked 2 alerts, fired 0". So the backend works — nothing has
fired yet because neither of your two alerts has flipped from no-signal to
signal since you created them (about 10 minutes ago). On a 1D EMA cross that can
take days.

Two real problems behind the silence:

- Your Telegram is **not linked**. The code on the alerts page was generated but
  never confirmed by the bot, so a Telegram alert would be attempted and quietly
  dropped.
- Nothing in the app tells you any of this. No last-checked time, no delivery
  history, no link status, no way to test.

Also found: you have the same alert saved twice, and alerts only notify when a
signal turns **on** — never when it turns off, so you never get the exit side.

## How a message actually reaches you today

1. Every 5 minutes a job calls the site.
2. For each enabled alert it rebuilds the A/B ratio candles from cached prices and
   works out the current signal state.
3. If the state changed into a signal, it emails you and/or messages your Telegram,
   records the attempt, and won't repeat until the signal resets.

Important: that job calls the **published** site, so alert changes only take effect
after you publish.

## What I will build

### 1. Confidence on the alerts page
- A line at the top: when the checker last ran and how many of your alerts it looked at.
- Each alert shows its current state (waiting / in signal) and when it last fired.
- A "Recent notifications" list showing every send attempt, channel, and whether
  it succeeded or failed — failures say why in plain words.
- A **Send test notification** button that sends a sample message to your chosen
  channels right away, so you can prove email and Telegram work without waiting
  for a real signal.

### 2. Telegram that actually links
- A clear Telegram block with status: Not linked / Linked as @you.
- A one-tap **Open Telegram and link** button (deep link that pre-fills the code),
  plus the code to copy, plus a "Get a new code" and an "Unlink" option.
- Page re-checks link status when it regains focus, so it flips to Linked without
  a manual reload.

### 3. A bot that talks back
Right now the bot only understands a linking code. It will handle:
- `/start` (with or without a code) — welcome, link if a code is present, otherwise
  explain where to find one.
- `/status` — membership and link status.
- `/alerts` — list your active alerts.
- `/mute` and `/unmute` — pause and resume Telegram delivery.
- `/unlink` — disconnect this chat.
- `/help` — the command list.
- Anything else — a short nudge to `/help`.
Every alert message will name the pair, the signal, the timeframe, the direction,
and link back to that chart.

### 4. Fewer surprises
- Block creating a duplicate alert (same pair, timeframe and signal), and remove
  the existing duplicate.
- Send the exit side too: notify when a signal turns off, labelled clearly, so a
  buy signal and its later close both reach you.

## Technical notes

- `src/routes/_authenticated/alerts.tsx`: new status header, per-alert state, a
  deliveries list from `alert_deliveries`, test-send button, reworked Telegram block
  with `t.me/<bot>?start=<code>` deep link and focus revalidation.
- `src/lib/alerts.functions.ts`: add `listDeliveries`, `sendTestAlert`,
  `regenerateTelegramCode`, `unlinkTelegram`, `getAlertRunStatus`; extract the email
  and Telegram senders from the cron route into `src/lib/notify.server.ts` so both
  the job and the test button use one path, and return the provider's error text
  into `alert_deliveries` (add a nullable `detail` column, plus `checked_at`/`last_run`
  tracking in a small `job_runs` table or a timestamp on `alerts`).
- `src/routes/api/public/telegram/webhook.ts`: command router (`/start`, `/status`,
  `/alerts`, `/mute`, `/unmute`, `/unlink`, `/help`); add `muted boolean` to
  `telegram_links`; keep the secret-token check.
- `src/routes/api/public/cron/run-alerts.ts`: fire on both entries and exits, skip
  muted Telegram chats, write `detail` on failures, record the run.
- Migration: `alert_deliveries.detail text`, `telegram_links.muted boolean default false`,
  unique index on `alerts (user_id, token_a, token_b, timeframe, kind)` after deleting
  the duplicate row.

## Testing after this ships

1. Publish (the checker calls the published site).
2. Alerts page → Telegram block → tap the link button, bot replies "Linked".
3. Send `/status` and `/alerts` to the bot to confirm it answers.
4. Press **Send test notification** → message arrives in Telegram and inbox, and
   appears in Recent notifications as succeeded.
5. Create a 15m alert on a lively pair to see a genuine signal fire within the hour.
