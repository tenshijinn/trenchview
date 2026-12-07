CREATE TABLE public.agent_api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL DEFAULT 'Agent key',
  key_hash text NOT NULL UNIQUE,
  key_prefix text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);

CREATE INDEX agent_api_keys_user_idx ON public.agent_api_keys (user_id, created_at DESC);

-- The stored fingerprint is never readable through the Data API.
GRANT SELECT (id, user_id, name, key_prefix, created_at, last_used_at) ON public.agent_api_keys TO authenticated;
GRANT INSERT, DELETE ON public.agent_api_keys TO authenticated;
GRANT ALL ON public.agent_api_keys TO service_role;

ALTER TABLE public.agent_api_keys ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own agent keys" ON public.agent_api_keys
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Users create own agent keys" ON public.agent_api_keys
  FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Users delete own agent keys" ON public.agent_api_keys
  FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

CREATE FUNCTION public.agent_api_keys_limit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (SELECT count(*) FROM public.agent_api_keys k WHERE k.user_id = NEW.user_id) >= 5 THEN
    RAISE EXCEPTION 'You can have up to 5 API keys. Revoke one first.';
  END IF;
  IF NEW.key_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid key fingerprint.';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.agent_api_keys_limit() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER agent_api_keys_limit BEFORE INSERT ON public.agent_api_keys
  FOR EACH ROW EXECUTE FUNCTION public.agent_api_keys_limit();

-- Internal: which existing account a presented key belongs to.
CREATE FUNCTION public.agent_key_owner(_key text) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT k.user_id
  FROM public.agent_api_keys k
  JOIN auth.users u ON u.id = k.user_id
  WHERE _key LIKE 'tv\_%' AND length(_key) >= 40
    AND k.key_hash = encode(sha256(convert_to(_key, 'UTF8')), 'hex')
$$;
REVOKE EXECUTE ON FUNCTION public.agent_key_owner(text) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.agent_key_whoami(_key text)
RETURNS TABLE (uid uuid, email text, sub_status text, sub_source text, sub_period_end timestamptz)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := public.agent_key_owner(_key);
BEGIN
  IF _uid IS NULL THEN RETURN; END IF;
  UPDATE public.agent_api_keys k SET last_used_at = now()
  WHERE k.key_hash = encode(sha256(convert_to(_key, 'UTF8')), 'hex')
    AND (k.last_used_at IS NULL OR k.last_used_at < now() - interval '5 minutes');
  RETURN QUERY
  SELECT _uid, u.email::text, s.status, s.source, s.current_period_end
  FROM auth.users u
  LEFT JOIN LATERAL (
    SELECT sb.status, sb.source, sb.current_period_end
    FROM public.subscriptions sb
    WHERE sb.user_id = _uid
      AND sb.status IN ('active', 'trialing', 'past_due')
      AND sb.current_period_end > now()
    ORDER BY sb.current_period_end DESC
    LIMIT 1
  ) s ON true
  WHERE u.id = _uid;
END $$;

CREATE FUNCTION public.agent_key_list_alerts(_key text) RETURNS SETOF public.alerts
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT a.* FROM public.alerts a
  WHERE a.user_id = public.agent_key_owner(_key)
  ORDER BY a.created_at DESC
$$;

CREATE FUNCTION public.agent_key_create_alert(
  _key text, _token_a text, _token_b text, _symbol_a text, _symbol_b text,
  _timeframe text, _kind text, _config jsonb, _notify_email boolean, _notify_telegram boolean
) RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := public.agent_key_owner(_key);
  _id uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Invalid API key.'; END IF;
  INSERT INTO public.alerts (user_id, token_a, token_b, symbol_a, symbol_b, timeframe, kind, config, notify_email, notify_telegram)
  VALUES (_uid, _token_a, _token_b, _symbol_a, _symbol_b, _timeframe, _kind, _config, _notify_email, _notify_telegram)
  RETURNING id INTO _id;
  RETURN _id;
END $$;

CREATE FUNCTION public.agent_key_delete_alert(_key text, _id uuid) RETURNS boolean
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := public.agent_key_owner(_key);
  _n integer;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Invalid API key.'; END IF;
  DELETE FROM public.alerts a WHERE a.id = _id AND a.user_id = _uid;
  GET DIAGNOSTICS _n = ROW_COUNT;
  RETURN _n > 0;
END $$;

REVOKE EXECUTE ON FUNCTION public.agent_key_whoami(text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.agent_key_list_alerts(text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.agent_key_create_alert(text, text, text, text, text, text, text, jsonb, boolean, boolean) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.agent_key_delete_alert(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.agent_key_whoami(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.agent_key_list_alerts(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.agent_key_create_alert(text, text, text, text, text, text, text, jsonb, boolean, boolean) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.agent_key_delete_alert(text, uuid) TO anon, authenticated, service_role;