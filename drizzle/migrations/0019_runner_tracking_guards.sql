ALTER POLICY runner_positions_read_own ON public.runner_positions USING ((select auth.uid())=user_id);
ALTER TABLE public.runner_positions ADD COLUMN last_checked_time bigint;
CREATE FUNCTION public.validate_runner_alert_v1() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.kind='trending_runner' THEN
 IF NEW.token_a<>'trending:leader' OR NEW.symbol_a<>'RUNNER' OR NEW.token_b LIKE 'hl:%' OR NEW.token_b LIKE 'lp:%' OR NOT EXISTS(SELECT 1 FROM public.market_tokens WHERE id=NEW.token_b) THEN RAISE EXCEPTION 'Choose a listed on-chain starting token.'; END IF;
 IF jsonb_typeof(NEW.config->'signals') IS DISTINCT FROM 'array' OR jsonb_array_length(NEW.config->'signals') NOT BETWEEN 1 AND 5 THEN RAISE EXCEPTION 'Choose between 1 and 5 indicators.'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements_text(NEW.config->'signals') k WHERE k NOT IN ('ema','sma','bb','supertrend','usd-anchor','vwap','rsi','macd','adx')) THEN RAISE EXCEPTION 'Invalid indicator.'; END IF;
 IF NOT NEW.timeframe IN ('5m','15m','30m','1h','4h','12h','1d','1w','1mo') THEN RAISE EXCEPTION 'Invalid timeframe.'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_runner_alert BEFORE INSERT OR UPDATE OF kind,config,token_a,token_b,timeframe ON public.alerts FOR EACH ROW EXECUTE FUNCTION public.validate_runner_alert_v1();