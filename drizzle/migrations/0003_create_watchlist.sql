CREATE TABLE public.watchlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  token_a text NOT NULL,
  token_b text NOT NULL,
  symbol_a text NOT NULL DEFAULT '',
  symbol_b text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, token_a, token_b)
);
GRANT SELECT, DELETE ON public.watchlist TO authenticated;
GRANT ALL ON public.watchlist TO service_role;
ALTER TABLE public.watchlist ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own watchlist" ON public.watchlist FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users delete own watchlist" ON public.watchlist FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.watchlist_limit()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF (SELECT count(*) FROM public.watchlist WHERE user_id = NEW.user_id) >= 50 THEN
    RAISE EXCEPTION 'Watchlist limit reached (50 pairs). Remove a pair to add a new one.';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER watchlist_limit BEFORE INSERT ON public.watchlist FOR EACH ROW EXECUTE FUNCTION public.watchlist_limit();