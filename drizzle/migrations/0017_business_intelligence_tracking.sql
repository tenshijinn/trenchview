CREATE TABLE public.analytics_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  event text NOT NULL,
  session_id text NOT NULL,
  user_id uuid,
  path text NOT NULL DEFAULT '',
  host text NOT NULL DEFAULT '',
  referrer_host text NOT NULL DEFAULT '',
  utm_source text NOT NULL DEFAULT '',
  utm_medium text NOT NULL DEFAULT '',
  utm_campaign text NOT NULL DEFAULT '',
  props jsonb NOT NULL DEFAULT '{}'::jsonb,
  internal boolean NOT NULL DEFAULT false
);
CREATE INDEX analytics_events_created_idx ON public.analytics_events (created_at);
CREATE INDEX analytics_events_event_created_idx ON public.analytics_events (event, created_at);
CREATE INDEX analytics_events_user_created_idx ON public.analytics_events (user_id, created_at) WHERE user_id IS NOT NULL;
GRANT ALL ON public.analytics_events TO service_role;
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.api_usage_daily (
  day date NOT NULL,
  provider text NOT NULL,
  item text NOT NULL,
  requests integer NOT NULL DEFAULT 0,
  errors integer NOT NULL DEFAULT 0,
  rate_limited integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, provider, item)
);
GRANT ALL ON public.api_usage_daily TO service_role;
ALTER TABLE public.api_usage_daily ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bi_sync_state (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.bi_sync_state TO service_role;
ALTER TABLE public.bi_sync_state ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bi_notion_rows (
  db text NOT NULL,
  row_key text NOT NULL,
  page_id text NOT NULL,
  hash text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (db, row_key)
);
GRANT ALL ON public.bi_notion_rows TO service_role;
ALTER TABLE public.bi_notion_rows ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bi_sync_runs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  ok boolean NOT NULL DEFAULT false,
  written integer NOT NULL DEFAULT 0,
  pending integer NOT NULL DEFAULT 0,
  detail text
);
GRANT ALL ON public.bi_sync_runs TO service_role;
ALTER TABLE public.bi_sync_runs ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.bump_api_usage(_provider text, _item text, _requests integer, _errors integer, _rate_limited integer)
RETURNS void LANGUAGE sql SET search_path = public AS $$
  INSERT INTO public.api_usage_daily (day, provider, item, requests, errors, rate_limited)
  VALUES ((now() AT TIME ZONE 'utc')::date, left(_provider, 40), left(_item, 80), greatest(_requests, 0), greatest(_errors, 0), greatest(_rate_limited, 0))
  ON CONFLICT (day, provider, item) DO UPDATE SET
    requests = api_usage_daily.requests + excluded.requests,
    errors = api_usage_daily.errors + excluded.errors,
    rate_limited = api_usage_daily.rate_limited + excluded.rate_limited;
$$;
REVOKE EXECUTE ON FUNCTION public.bump_api_usage(text, text, integer, integer, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bump_api_usage(text, text, integer, integer, integer) TO service_role;

CREATE FUNCTION public.bi_snapshot(_from date, _to date, _internal_emails text[])
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
WITH internal AS (
  SELECT id FROM auth.users WHERE lower(email) = ANY (_internal_emails)
),
days AS (
  SELECT d::date AS day FROM generate_series(_from::timestamp, _to::timestamp, interval '1 day') d
),
u AS (
  SELECT id, (created_at AT TIME ZONE 'utc')::date AS day FROM auth.users WHERE id NOT IN (SELECT id FROM internal)
),
ev AS (
  SELECT e.*, (e.created_at AT TIME ZONE 'utc')::date AS day
  FROM analytics_events e
  WHERE NOT e.internal
    AND (e.user_id IS NULL OR e.user_id NOT IN (SELECT id FROM internal))
    AND e.created_at >= ((_from - 30)::timestamp AT TIME ZONE 'utc')
    AND e.created_at < ((_to + 1)::timestamp AT TIME ZONE 'utc')
),
t AS (
  SELECT min((created_at AT TIME ZONE 'utc')::date) AS first_day FROM analytics_events WHERE NOT internal
),
subs AS (
  SELECT s.user_id, s.source, s.status,
    (s.created_at AT TIME ZONE 'utc')::date AS c_day,
    (s.current_period_end AT TIME ZONE 'utc')::date AS end_day,
    (s.updated_at AT TIME ZONE 'utc')::date AS u_day
  FROM subscriptions s
  WHERE s.environment = 'live' AND s.user_id NOT IN (SELECT id FROM internal)
),
core AS (
  SELECT d.day,
    (SELECT count(*) FROM u WHERE u.day = d.day) AS new_registrations,
    (SELECT count(*) FROM u WHERE u.day <= d.day) AS total_members,
    (SELECT count(DISTINCT user_id) FROM subs WHERE source <> 'comp' AND c_day <= d.day AND end_day >= d.day AND NOT (status = 'canceled' AND u_day <= d.day)) AS paid_members,
    (SELECT count(DISTINCT user_id) FROM subs WHERE source = 'comp' AND c_day <= d.day AND end_day >= d.day AND NOT (status = 'canceled' AND u_day <= d.day)) AS comp_members,
    (SELECT count(*) FROM subs WHERE source <> 'comp' AND c_day = d.day) AS new_subscriptions,
    (SELECT count(*) FROM subs WHERE source = 'solana' AND c_day = d.day) AS wallet_passes,
    (SELECT count(*) FROM subs WHERE source <> 'comp' AND status = 'canceled' AND u_day = d.day) AS cancelled_subscriptions,
    (SELECT count(*) FROM subs WHERE source <> 'comp' AND end_day = d.day AND end_day < (now() AT TIME ZONE 'utc')::date) AS expired_subscriptions,
    CASE WHEN t.first_day IS NULL OR d.day < t.first_day THEN NULL ELSE (SELECT count(DISTINCT session_id) FROM ev WHERE ev.day = d.day) END AS visits,
    CASE WHEN t.first_day IS NULL OR d.day < t.first_day THEN NULL ELSE (SELECT count(*) FROM ev WHERE ev.day = d.day AND event = 'page_view') END AS page_views,
    CASE WHEN t.first_day IS NULL OR d.day < t.first_day THEN NULL ELSE (SELECT count(DISTINCT user_id) FROM ev WHERE ev.day = d.day) END AS active_users,
    CASE WHEN t.first_day IS NULL OR d.day < t.first_day THEN NULL ELSE (SELECT count(DISTINCT user_id) FROM ev WHERE ev.day BETWEEN d.day - 6 AND d.day) END AS weekly_active_users,
    CASE WHEN t.first_day IS NULL OR d.day < t.first_day THEN NULL ELSE (SELECT count(DISTINCT user_id) FROM ev WHERE ev.day BETWEEN d.day - 29 AND d.day) END AS monthly_active_users,
    CASE WHEN t.first_day IS NULL OR d.day < t.first_day THEN NULL ELSE (SELECT count(DISTINCT ev.user_id) FROM ev JOIN u ON u.id = ev.user_id WHERE ev.day = d.day AND u.day < d.day) END AS returning_users,
    CASE WHEN t.first_day IS NULL OR d.day < t.first_day THEN NULL ELSE (SELECT count(*) FROM ev WHERE ev.day = d.day AND event = 'chart_opened') END AS charts_opened,
    CASE WHEN t.first_day IS NULL OR d.day < t.first_day THEN NULL ELSE (SELECT count(*) FROM ev WHERE ev.day = d.day AND event = 'backtest_run') END AS backtests,
    CASE WHEN t.first_day IS NULL OR d.day < t.first_day THEN NULL ELSE (SELECT count(*) FROM ev WHERE ev.day = d.day AND event = 'swap_started') END AS swaps_started,
    (SELECT count(*) FROM alerts a WHERE (a.created_at AT TIME ZONE 'utc')::date = d.day AND a.user_id NOT IN (SELECT id FROM internal)) AS alerts_created,
    (SELECT count(*) FROM alert_signals a WHERE (a.created_at AT TIME ZONE 'utc')::date = d.day AND a.user_id NOT IN (SELECT id FROM internal)) AS alerts_triggered,
    (SELECT sum(requests) FROM api_usage_daily a WHERE a.day = d.day AND a.provider = 'mcp') AS mcp_requests,
    (SELECT sum(requests) FROM api_usage_daily a WHERE a.day = d.day AND a.provider <> 'mcp') AS api_requests,
    (SELECT sum(errors) FROM api_usage_daily a WHERE a.day = d.day AND a.provider <> 'mcp') AS api_errors,
    (SELECT sum(rate_limited) FROM api_usage_daily a WHERE a.day = d.day AND a.provider <> 'mcp') AS rate_limit_incidents,
    (SELECT count(*) FROM job_runs j WHERE j.job = 'run-alerts' AND (j.created_at AT TIME ZONE 'utc')::date = d.day) AS alert_job_runs,
    (SELECT count(*) FROM alert_deliveries a WHERE a.ok AND (a.created_at AT TIME ZONE 'utc')::date = d.day) AS notifications_sent,
    (SELECT count(*) FROM alert_deliveries a WHERE NOT a.ok AND (a.created_at AT TIME ZONE 'utc')::date = d.day) AS notifications_failed,
    CASE WHEN t.first_day IS NULL OR d.day < t.first_day THEN NULL ELSE (SELECT count(*) FROM ev WHERE ev.day = d.day) END AS events_recorded
  FROM days d CROSS JOIN t
),
sess AS (
  SELECT day, session_id,
    max(coalesce(nullif(utm_source, ''), nullif(referrer_host, ''), 'Direct')) AS source,
    max(utm_campaign) AS campaign,
    (array_agg(path ORDER BY created_at) FILTER (WHERE event = 'page_view'))[1] AS landing,
    count(*) FILTER (WHERE event = 'page_view') AS views,
    (array_agg(user_id) FILTER (WHERE user_id IS NOT NULL))[1] AS user_id
  FROM ev WHERE day BETWEEN _from AND _to
  GROUP BY day, session_id
),
sess2 AS (
  SELECT s.*, EXISTS (SELECT 1 FROM u WHERE u.id = s.user_id AND u.day = s.day) AS signed_up FROM sess s
),
acq_source AS (
  SELECT 'Source'::text AS kind, day, source AS name, count(*) AS visits, sum(views) AS page_views, count(*) FILTER (WHERE signed_up) AS signups,
    row_number() OVER (PARTITION BY day ORDER BY count(*) DESC, source) AS rn
  FROM sess2 GROUP BY day, source
),
acq_campaign AS (
  SELECT 'Campaign'::text AS kind, day, campaign AS name, count(*) AS visits, sum(views) AS page_views, count(*) FILTER (WHERE signed_up) AS signups,
    row_number() OVER (PARTITION BY day ORDER BY count(*) DESC, campaign) AS rn
  FROM sess2 WHERE campaign <> '' GROUP BY day, campaign
),
acq_landing AS (
  SELECT 'Landing page'::text AS kind, day, landing AS name, count(*) AS visits, sum(views) AS page_views, count(*) FILTER (WHERE signed_up) AS signups,
    row_number() OVER (PARTITION BY day ORDER BY count(*) DESC, landing) AS rn
  FROM sess2 WHERE landing IS NOT NULL GROUP BY day, landing
),
acq AS (
  SELECT kind, day, name, visits, page_views, signups FROM acq_source WHERE rn <= 10
  UNION ALL
  SELECT kind, day, name, visits, page_views, signups FROM acq_campaign WHERE rn <= 5
  UNION ALL
  SELECT kind, day, name, visits, page_views, signups FROM acq_landing WHERE rn <= 5
),
feat AS (
  SELECT day, event AS key, count(*)::bigint AS uses, count(DISTINCT session_id)::bigint AS visits, count(DISTINCT user_id)::bigint AS users
  FROM ev WHERE day BETWEEN _from AND _to AND event <> 'page_view' GROUP BY day, event
  UNION ALL
  SELECT day, event || ':' || (props ->> 'kind'), count(*)::bigint, count(DISTINCT session_id)::bigint, count(DISTINCT user_id)::bigint
  FROM ev WHERE day BETWEEN _from AND _to AND props ? 'kind' GROUP BY day, event, props ->> 'kind'
  UNION ALL
  SELECT (created_at AT TIME ZONE 'utc')::date, 'alert_created', count(*)::bigint, NULL::bigint, count(DISTINCT user_id)::bigint
  FROM alerts WHERE user_id NOT IN (SELECT id FROM internal) AND (created_at AT TIME ZONE 'utc')::date BETWEEN _from AND _to GROUP BY 1
  UNION ALL
  SELECT (created_at AT TIME ZONE 'utc')::date, 'alert_triggered', count(*)::bigint, NULL::bigint, count(DISTINCT user_id)::bigint
  FROM alert_signals WHERE user_id NOT IN (SELECT id FROM internal) AND (created_at AT TIME ZONE 'utc')::date BETWEEN _from AND _to GROUP BY 1
  UNION ALL
  SELECT (created_at AT TIME ZONE 'utc')::date, 'watchlist_added', count(*)::bigint, NULL::bigint, count(DISTINCT user_id)::bigint
  FROM watchlist WHERE user_id NOT IN (SELECT id FROM internal) AND (created_at AT TIME ZONE 'utc')::date BETWEEN _from AND _to GROUP BY 1
  UNION ALL
  SELECT (created_at AT TIME ZONE 'utc')::date, 'community_post_pinned', count(*)::bigint, NULL::bigint, count(DISTINCT user_id)::bigint
  FROM chart_calls WHERE user_id NOT IN (SELECT id FROM internal) AND (created_at AT TIME ZONE 'utc')::date BETWEEN _from AND _to GROUP BY 1
  UNION ALL
  SELECT (created_at AT TIME ZONE 'utc')::date, 'wallet_tracked', count(*)::bigint, NULL::bigint, count(DISTINCT user_id)::bigint
  FROM tracked_wallets WHERE NOT hidden AND user_id NOT IN (SELECT id FROM internal) AND (created_at AT TIME ZONE 'utc')::date BETWEEN _from AND _to GROUP BY 1
  UNION ALL
  SELECT (created_at AT TIME ZONE 'utc')::date, 'agent_key_created', count(*)::bigint, NULL::bigint, count(DISTINCT user_id)::bigint
  FROM agent_api_keys WHERE user_id NOT IN (SELECT id FROM internal) AND (created_at AT TIME ZONE 'utc')::date BETWEEN _from AND _to GROUP BY 1
  UNION ALL
  SELECT day, 'mcp_request', sum(requests)::bigint, NULL::bigint, NULL::bigint FROM api_usage_daily WHERE provider = 'mcp' AND day BETWEEN _from AND _to GROUP BY day
),
pair_rank AS (
  SELECT day, props ->> 'pair' AS pair, count(*) AS uses, count(DISTINCT session_id) AS visits,
    row_number() OVER (PARTITION BY day ORDER BY count(*) DESC, props ->> 'pair') AS rn
  FROM ev WHERE day BETWEEN _from AND _to AND event = 'chart_opened' AND props ? 'pair' GROUP BY day, props ->> 'pair'
),
api AS (
  SELECT day, provider, item, requests, errors, rate_limited FROM api_usage_daily WHERE day BETWEEN _from AND _to
)
SELECT jsonb_build_object(
  'days', (SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.day), '[]'::jsonb) FROM core c),
  'acquisition', (SELECT coalesce(jsonb_agg(to_jsonb(a)), '[]'::jsonb) FROM acq a),
  'features', (SELECT coalesce(jsonb_agg(to_jsonb(f)), '[]'::jsonb) FROM feat f),
  'pairs', (SELECT coalesce(jsonb_agg(jsonb_build_object('day', p.day, 'pair', p.pair, 'uses', p.uses, 'visits', p.visits)), '[]'::jsonb) FROM pair_rank p WHERE p.rn <= 10),
  'api', (SELECT coalesce(jsonb_agg(to_jsonb(a)), '[]'::jsonb) FROM api a),
  'totals', jsonb_build_object(
    'members', (SELECT count(*) FROM u),
    'first_member_day', (SELECT min(day) FROM u),
    'tracking_since', (SELECT first_day FROM t),
    'visits', (SELECT count(DISTINCT session_id) FROM analytics_events e WHERE NOT e.internal AND (e.user_id IS NULL OR e.user_id NOT IN (SELECT id FROM internal))),
    'page_views', (SELECT count(*) FROM analytics_events e WHERE NOT e.internal AND e.event = 'page_view' AND (e.user_id IS NULL OR e.user_id NOT IN (SELECT id FROM internal))),
    'charts_opened', (SELECT count(*) FROM analytics_events e WHERE NOT e.internal AND e.event = 'chart_opened' AND (e.user_id IS NULL OR e.user_id NOT IN (SELECT id FROM internal))),
    'backtests', (SELECT count(*) FROM analytics_events e WHERE NOT e.internal AND e.event = 'backtest_run' AND (e.user_id IS NULL OR e.user_id NOT IN (SELECT id FROM internal))),
    'alerts_triggered', (SELECT count(*) FROM alert_signals a WHERE a.user_id NOT IN (SELECT id FROM internal)),
    'mcp_requests', (SELECT sum(requests) FROM api_usage_daily WHERE provider = 'mcp'),
    'api_requests', (SELECT sum(requests) FROM api_usage_daily WHERE provider <> 'mcp'),
    'api_errors', (SELECT sum(errors) FROM api_usage_daily WHERE provider <> 'mcp'),
    'agent_keys', (SELECT count(*) FROM agent_api_keys WHERE user_id NOT IN (SELECT id FROM internal)),
    'agent_keys_used_30d', (SELECT count(*) FROM agent_api_keys WHERE user_id NOT IN (SELECT id FROM internal) AND last_used_at > now() - interval '30 days'),
    'database_bytes', pg_database_size(current_database())
  )
);
$$;
REVOKE EXECUTE ON FUNCTION public.bi_snapshot(date, date, text[]) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bi_snapshot(date, date, text[]) TO service_role;