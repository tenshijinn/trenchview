DROP POLICY IF EXISTS "Read encrypted social envelopes only" ON public.social_post_preparations;
REVOKE ALL PRIVILEGES ON TABLE public.social_post_preparations FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.social_post_preparations TO service_role;
ALTER TABLE public.social_post_preparations ENABLE ROW LEVEL SECURITY;