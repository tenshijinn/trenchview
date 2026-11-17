DROP POLICY IF EXISTS "Signed-in users can see job runs" ON public.job_runs;
REVOKE SELECT ON public.job_runs FROM authenticated, anon;
GRANT ALL ON public.job_runs TO service_role;
