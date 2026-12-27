REVOKE ALL ON TABLE public.runner_positions FROM anon,authenticated;
GRANT SELECT ON TABLE public.runner_positions TO authenticated;
GRANT ALL ON TABLE public.runner_positions TO service_role;