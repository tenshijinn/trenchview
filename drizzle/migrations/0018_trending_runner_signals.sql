ALTER TABLE public.alerts DROP CONSTRAINT alerts_kind_check;
ALTER TABLE public.alerts ADD CONSTRAINT alerts_kind_check CHECK (kind IN ('signals','ema_cross','sma200','supertrend','rsi','macd','bollinger','ratio_move','trending_runner'));
CREATE TABLE public.runner_positions (
 alert_id uuid PRIMARY KEY REFERENCES public.alerts(id) ON DELETE CASCADE,
 user_id uuid NOT NULL,
 current_id text NOT NULL, current_symbol text NOT NULL,
 reference_id text, reference_symbol text, entry_time bigint, stop_ratio double precision,
 pending jsonb, last_signal_id uuid, last_outcome text, last_transaction text,
 blocked_key text, lease_token uuid, lease_until timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX runner_positions_user_idx ON public.runner_positions(user_id);
GRANT SELECT ON public.runner_positions TO authenticated;
GRANT ALL ON public.runner_positions TO service_role;
ALTER TABLE public.runner_positions ENABLE ROW LEVEL SECURITY;
CREATE POLICY runner_positions_read_own ON public.runner_positions FOR SELECT TO authenticated USING (auth.uid()=user_id);
CREATE FUNCTION public.claim_runner_v1(_alert uuid,_lease uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _row public.runner_positions;
BEGIN
 INSERT INTO public.runner_positions(alert_id,user_id,current_id,current_symbol)
 SELECT id,user_id,token_b,symbol_b FROM public.alerts WHERE id=_alert AND kind='trending_runner' AND enabled
 ON CONFLICT DO NOTHING;
 UPDATE public.runner_positions SET lease_token=_lease,lease_until=now()+interval '4 minutes'
 WHERE alert_id=_alert AND (lease_until IS NULL OR lease_until<now()) RETURNING * INTO _row;
 IF NOT FOUND THEN RETURN NULL; END IF;
 RETURN to_jsonb(_row);
END $$;
REVOKE ALL ON FUNCTION public.claim_runner_v1(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_runner_v1(uuid,uuid) TO service_role;
CREATE FUNCTION public.stage_runner_v1(_alert uuid,_lease uuid,_payload jsonb,_blocked text,_stop double precision) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _uid uuid;
BEGIN
 SELECT user_id INTO _uid FROM public.runner_positions WHERE alert_id=_alert AND lease_token=_lease AND lease_until>now() AND pending IS NULL FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 IF _payload IS NOT NULL THEN
 INSERT INTO public.alert_signals(id,alert_id,user_id,signal,payload) VALUES ((_payload->>'id')::uuid,_alert,_uid,'rotate',_payload);
 END IF;
 UPDATE public.runner_positions SET pending=_payload, blocked_key=_blocked,stop_ratio=_stop,updated_at=now() WHERE alert_id=_alert;
 UPDATE public.alerts SET last_state=CASE WHEN _payload IS NULL THEN 'holding' ELSE 'rotation_pending' END,
 last_fired_at=CASE WHEN _payload IS NULL THEN last_fired_at ELSE now() END WHERE id=_alert;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.stage_runner_v1(uuid,uuid,jsonb,text,double precision) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.stage_runner_v1(uuid,uuid,jsonb,text,double precision) TO service_role;
CREATE FUNCTION public.runner_status_for_v1(_uid uuid,_alert uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 SELECT jsonb_build_object('alert_id',alert_id,'current_id',current_id,'current_symbol',current_symbol,'pending',pending,'last_signal_id',last_signal_id,'last_outcome',last_outcome,'last_transaction',last_transaction) FROM public.runner_positions WHERE alert_id=_alert AND user_id=_uid;
$$;
REVOKE ALL ON FUNCTION public.runner_status_for_v1(uuid,uuid) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.runner_ack_for_v1(_uid uuid,_alert uuid,_signal uuid,_outcome text,_transaction text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _row public.runner_positions; _p jsonb;
BEGIN
 IF _uid IS NULL OR _outcome NOT IN ('executed','rejected') THEN RAISE EXCEPTION 'Invalid confirmation.'; END IF;
 IF _outcome='executed' AND (length(trim(coalesce(_transaction,'')))<8 OR length(_transaction)>500) THEN RAISE EXCEPTION 'Provide the completed transaction reference.'; END IF;
 SELECT * INTO _row FROM public.runner_positions WHERE alert_id=_alert AND user_id=_uid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Runner alert not found.'; END IF;
 IF _row.last_signal_id=_signal THEN RETURN jsonb_build_object('ok',true,'outcome',_row.last_outcome); END IF;
 _p:=_row.pending;
 IF _p IS NULL OR (_p->>'id')::uuid<>_signal THEN RAISE EXCEPTION 'This rotation is not pending.'; END IF;
 IF _outcome='executed' THEN
 UPDATE public.runner_positions SET reference_id=current_id,reference_symbol=current_symbol,
 current_id=_p->>'token_a',current_symbol=_p->>'symbol_a',entry_time=(_p->'rotation'->>'entry_candle_time')::bigint,
 stop_ratio=(_p->>'trailing_stop_ratio')::double precision WHERE alert_id=_alert;
 END IF;
 UPDATE public.runner_positions SET pending=NULL,last_signal_id=_signal,last_outcome=_outcome,last_transaction=CASE WHEN _outcome='executed' THEN _transaction ELSE NULL END,
 blocked_key=_p->'rotation'->>'decision_key',lease_token=NULL,lease_until=NULL,updated_at=now() WHERE alert_id=_alert;
 UPDATE public.alerts SET last_state='holding' WHERE id=_alert;
 RETURN jsonb_build_object('ok',true,'outcome',_outcome);
END $$;
REVOKE ALL ON FUNCTION public.runner_ack_for_v1(uuid,uuid,uuid,text,text) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.runner_status_v1(_alert uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT public.runner_status_for_v1(auth.uid(),_alert); $$;
CREATE FUNCTION public.runner_ack_v1(_alert uuid,_signal uuid,_outcome text,_transaction text DEFAULT NULL) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT public.runner_ack_for_v1(auth.uid(),_alert,_signal,_outcome,_transaction); $$;
REVOKE ALL ON FUNCTION public.runner_status_v1(uuid),public.runner_ack_v1(uuid,uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.runner_status_v1(uuid),public.runner_ack_v1(uuid,uuid,text,text) TO authenticated;
CREATE FUNCTION public.agent_key_runner_status_v1(_key text,_alert uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT public.runner_status_for_v1(public.agent_key_owner(_key),_alert); $$;
CREATE FUNCTION public.agent_key_runner_ack_v1(_key text,_alert uuid,_signal uuid,_outcome text,_transaction text DEFAULT NULL) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$ SELECT public.runner_ack_for_v1(public.agent_key_owner(_key),_alert,_signal,_outcome,_transaction); $$;
REVOKE ALL ON FUNCTION public.agent_key_runner_status_v1(text,uuid),public.agent_key_runner_ack_v1(text,uuid,uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.agent_key_runner_status_v1(text,uuid),public.agent_key_runner_ack_v1(text,uuid,uuid,text,text) TO anon,authenticated;
