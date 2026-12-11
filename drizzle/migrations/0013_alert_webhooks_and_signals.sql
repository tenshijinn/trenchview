ALTER TABLE public.alerts ADD COLUMN IF NOT EXISTS notify_webhook boolean NOT NULL DEFAULT false;

CREATE TABLE public.alert_webhooks (
  user_id uuid PRIMARY KEY,
  url text NOT NULL CHECK (url ~ '^https://[^[:space:]]+$' AND length(url) <= 500),
  secret text CHECK (secret IS NULL OR length(secret) BETWEEN 8 AND 200),
  has_secret boolean GENERATED ALWAYS AS (secret IS NOT NULL) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON public.alert_webhooks FROM PUBLIC, anon, authenticated;
GRANT SELECT (user_id, url, has_secret, created_at, updated_at) ON public.alert_webhooks TO authenticated;
GRANT INSERT (user_id, url, secret) ON public.alert_webhooks TO authenticated;
GRANT UPDATE (url, secret, updated_at) ON public.alert_webhooks TO authenticated;
GRANT DELETE ON public.alert_webhooks TO authenticated;
GRANT ALL ON public.alert_webhooks TO service_role;

ALTER TABLE public.alert_webhooks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own webhook" ON public.alert_webhooks
  FOR ALL TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE TABLE public.alert_signals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_id uuid REFERENCES public.alerts(id) ON DELETE SET NULL,
  user_id uuid NOT NULL,
  signal text NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX alert_signals_user_idx ON public.alert_signals (user_id, created_at DESC);

REVOKE ALL ON public.alert_signals FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.alert_signals TO authenticated;
GRANT ALL ON public.alert_signals TO service_role;

ALTER TABLE public.alert_signals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own signals" ON public.alert_signals
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

-- Personal-API-key callers: every function checks the key and acts only on its owner's rows.
CREATE FUNCTION public.agent_key_create_alert_v2(
  _key text, _token_a text, _token_b text, _symbol_a text, _symbol_b text, _timeframe text,
  _kind text, _config jsonb, _notify_email boolean, _notify_telegram boolean, _notify_webhook boolean
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  _uid uuid := public.agent_key_owner(_key);
  _id uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Invalid API key.'; END IF;
  INSERT INTO public.alerts (user_id, token_a, token_b, symbol_a, symbol_b, timeframe, kind, config, notify_email, notify_telegram, notify_webhook)
  VALUES (_uid, _token_a, _token_b, _symbol_a, _symbol_b, _timeframe, _kind, _config, _notify_email, _notify_telegram, _notify_webhook)
  RETURNING id INTO _id;
  RETURN _id;
END $$;

CREATE FUNCTION public.agent_key_get_webhook(_key text)
RETURNS TABLE(url text, has_secret boolean, updated_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT w.url, w.has_secret, w.updated_at FROM public.alert_webhooks w
  WHERE w.user_id = public.agent_key_owner(_key)
$$;

CREATE FUNCTION public.agent_key_set_webhook(_key text, _url text, _secret text, _keep_secret boolean)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  _uid uuid := public.agent_key_owner(_key);
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Invalid API key.'; END IF;
  INSERT INTO public.alert_webhooks (user_id, url, secret)
  VALUES (_uid, _url, _secret)
  ON CONFLICT (user_id) DO UPDATE
    SET url = EXCLUDED.url,
        secret = CASE WHEN _keep_secret THEN public.alert_webhooks.secret ELSE EXCLUDED.secret END,
        updated_at = now();
  RETURN true;
END $$;

CREATE FUNCTION public.agent_key_delete_webhook(_key text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  _uid uuid := public.agent_key_owner(_key);
  _n integer;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Invalid API key.'; END IF;
  DELETE FROM public.alert_webhooks w WHERE w.user_id = _uid;
  GET DIAGNOSTICS _n = ROW_COUNT;
  RETURN _n > 0;
END $$;

CREATE FUNCTION public.agent_key_list_signals(_key text, _since timestamptz, _limit integer)
RETURNS SETOF public.alert_signals
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT s.* FROM public.alert_signals s
  WHERE s.user_id = public.agent_key_owner(_key)
    AND (_since IS NULL OR s.created_at > _since)
  ORDER BY s.created_at DESC
  LIMIT least(greatest(coalesce(_limit, 20), 1), 100)
$$;

REVOKE ALL ON FUNCTION public.agent_key_create_alert_v2(text, text, text, text, text, text, text, jsonb, boolean, boolean, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.agent_key_get_webhook(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.agent_key_set_webhook(text, text, text, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.agent_key_delete_webhook(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.agent_key_list_signals(text, timestamptz, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.agent_key_create_alert_v2(text, text, text, text, text, text, text, jsonb, boolean, boolean, boolean) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agent_key_get_webhook(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agent_key_set_webhook(text, text, text, boolean) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agent_key_delete_webhook(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agent_key_list_signals(text, timestamptz, integer) TO anon, authenticated;