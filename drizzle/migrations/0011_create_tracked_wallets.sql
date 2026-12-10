CREATE TABLE public.tracked_wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  address text NOT NULL CHECK (address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 40),
  hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, address)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tracked_wallets TO authenticated;
GRANT ALL ON public.tracked_wallets TO service_role;
ALTER TABLE public.tracked_wallets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own tracked wallets" ON public.tracked_wallets FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users add own tracked wallets" ON public.tracked_wallets FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own tracked wallets" ON public.tracked_wallets FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users remove own tracked wallets" ON public.tracked_wallets FOR DELETE TO authenticated USING (auth.uid() = user_id);