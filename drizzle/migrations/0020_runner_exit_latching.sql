ALTER TABLE public.runner_positions ADD COLUMN exit_reason text;
CREATE FUNCTION public.runner_reset_check_v1() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN IF NEW.current_id IS DISTINCT FROM OLD.current_id THEN NEW.last_checked_time:=NEW.entry_time; NEW.exit_reason:=NULL; END IF; RETURN NEW; END $$;
CREATE TRIGGER runner_reset_check BEFORE UPDATE OF current_id ON public.runner_positions FOR EACH ROW EXECUTE FUNCTION public.runner_reset_check_v1();
CREATE OR REPLACE FUNCTION public.validate_runner_alert_v1() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.kind='trending_runner' THEN
 IF NEW.token_a<>'trending:leader' OR NEW.symbol_a<>'RUNNER' OR NEW.token_b LIKE 'hl:%' OR NEW.token_b LIKE 'lp:%' OR NOT EXISTS(SELECT 1 FROM public.market_tokens WHERE id=NEW.token_b) THEN RAISE EXCEPTION 'Choose a listed on-chain starting token.'; END IF;
 IF jsonb_typeof(NEW.config->'signals') IS DISTINCT FROM 'array' OR jsonb_array_length(NEW.config->'signals') NOT BETWEEN 1 AND 5 THEN RAISE EXCEPTION 'Choose between 1 and 5 indicators.'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements_text(NEW.config->'signals') k WHERE k NOT IN ('ema','sma','bb','supertrend','usd-anchor','vwap','rsi','macd','adx')) THEN RAISE EXCEPTION 'Invalid indicator.'; END IF;
 IF NEW.timeframe NOT IN ('5m','15m','1h','4h','12h','1d','1w','1M') THEN RAISE EXCEPTION 'Invalid timeframe.'; END IF;
 END IF;
 RETURN NEW;
END $$;