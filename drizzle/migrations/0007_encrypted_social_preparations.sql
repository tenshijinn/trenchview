CREATE TABLE public.social_post_preparations (
  post_date date NOT NULL,
  slot text NOT NULL CHECK (slot IN ('feature', 'chart')),
  envelope text NOT NULL CHECK (envelope ~ '^v1\.[a-f0-9]{24}\.[a-f0-9]+$'),
  prepared_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_date, slot)
);
GRANT SELECT ON public.social_post_preparations TO anon, authenticated;
GRANT ALL ON public.social_post_preparations TO service_role;
ALTER TABLE public.social_post_preparations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read encrypted social envelopes only" ON public.social_post_preparations FOR SELECT TO anon, authenticated USING (true);
COMMENT ON TABLE public.social_post_preparations IS 'AES-GCM encrypted owner-only social payloads; anonymous SELECT exposes ciphertext only. Decryption is restricted to owner-verified server handlers.';