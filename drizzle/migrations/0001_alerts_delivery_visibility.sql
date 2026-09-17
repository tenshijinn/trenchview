ALTER TABLE public.alert_deliveries ADD COLUMN IF NOT EXISTS detail text;
ALTER TABLE public.alert_deliveries ALTER COLUMN alert_id DROP NOT NULL;

ALTER TABLE public.telegram_links ADD COLUMN IF NOT EXISTS muted boolean NOT NULL DEFAULT false;

CREATE UNIQUE INDEX IF NOT EXISTS alerts_unique_per_user
  ON public.alerts (user_id, token_a, token_b, timeframe, kind);

CREATE TABLE IF NOT EXISTS public.job_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job text NOT NULL,
  checked integer NOT NULL DEFAULT 0,
  fired integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.job_runs TO authenticated;
GRANT ALL ON public.job_runs TO service_role;

ALTER TABLE public.job_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Signed-in users can see job runs"
  ON public.job_runs FOR SELECT TO authenticated USING (true);

CREATE INDEX IF NOT EXISTS job_runs_recent ON public.job_runs (job, created_at DESC);