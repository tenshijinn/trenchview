-- lovable-cron-fallback-reviewed: 288 runs/day; signal alerts are time-based and must fire within minutes of a candle close, no row change triggers them
CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_solana_signature_key
  ON public.subscriptions (solana_signature)
  WHERE solana_signature IS NOT NULL;

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

SELECT cron.unschedule('trenchingview-run-alerts')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'trenchingview-run-alerts');

SELECT cron.schedule(
  'trenchingview-run-alerts',
  '*/5 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://project--fb80865c-08b1-4186-bacc-e5ba31ba22eb.lovable.app/api/public/cron/run-alerts',
    headers := '{"Content-Type":"application/json","x-cron-secret":"bdd701fd21678d902cd275c0325e17b6883fd3b3b79c2043"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);