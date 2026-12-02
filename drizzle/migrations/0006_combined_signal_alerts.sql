ALTER TABLE public.alerts DROP CONSTRAINT IF EXISTS alerts_kind_check;
ALTER TABLE public.alerts ADD CONSTRAINT alerts_kind_check CHECK (kind = ANY (ARRAY['signals'::text, 'ema_cross'::text, 'sma200'::text, 'supertrend'::text, 'rsi'::text, 'macd'::text, 'bollinger'::text, 'ratio_move'::text]));
ALTER TABLE public.alerts DROP CONSTRAINT IF EXISTS alerts_unique_per_user;
DROP INDEX IF EXISTS public.alerts_unique_per_user;
CREATE UNIQUE INDEX alerts_unique_per_user ON public.alerts (user_id, token_a, token_b, timeframe, kind, config);