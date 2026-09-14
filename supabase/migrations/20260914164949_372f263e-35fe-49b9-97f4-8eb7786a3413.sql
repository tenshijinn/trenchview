CREATE TABLE public.market_tokens (
  id text PRIMARY KEY,
  symbol text NOT NULL,
  name text NOT NULL,
  image text NOT NULL DEFAULT '',
  chg_24h double precision,
  total_volume double precision,
  market_cap double precision,
  rank integer,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.market_tokens TO anon;
GRANT SELECT ON public.market_tokens TO authenticated;
GRANT ALL ON public.market_tokens TO service_role;
ALTER TABLE public.market_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Market tokens are public" ON public.market_tokens FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.market_series (
  token_id text NOT NULL,
  days text NOT NULL,
  points jsonb NOT NULL,
  volumes jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (token_id, days)
);

GRANT SELECT ON public.market_series TO anon;
GRANT SELECT ON public.market_series TO authenticated;
GRANT ALL ON public.market_series TO service_role;
ALTER TABLE public.market_series ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Market series are public" ON public.market_series FOR SELECT TO anon, authenticated USING (true);

CREATE INDEX market_tokens_rank_idx ON public.market_tokens (rank);
CREATE INDEX market_tokens_chg_idx ON public.market_tokens (chg_24h DESC);