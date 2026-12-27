import { alertSignalKeys, alertTrailingStop } from "./alert-signal";
import { buildRatio, TIMEFRAMES } from "./market";
import { cgFetch, loadSeries } from "./market-feed.server";
import { signalPayload } from "./alert-webhook";
import { runnerConfirmation, runnerDecisionKey, runnerEntryStop, runnerHoldingState, runnerTarget, type RunnerPosition, type RunnerToken } from "./runner-rotation";
import { resolveAssets } from "./token-contracts.server";
import { deliver } from "./notify.server";

export type RunnerAlert = {
  id: string; user_id: string; token_b: string; symbol_b: string; timeframe: string;
  kind: string; config: Record<string, unknown>; notify_email: boolean; notify_telegram: boolean;
  notify_webhook: boolean; notify_email_address: string | null;
};
type MarketRow = { id: string; symbol: string; name: string; image: string; current_price: number | null; market_cap: number | null; total_volume: number | null; price_change_percentage_24h: number | null };

/** Same USD 24h ranking and liquidity floors as the chart's gainer board, even if nobody opens it. */
export async function runnerLeaders(db: any): Promise<RunnerToken[]> {
  const read = async () => {
    const { data, error } = await db.from("market_tokens").select("id,symbol,rank,chg_24h,updated_at").not("rank", "is", null).gt("chg_24h", 0).order("rank").limit(20);
    if (error) throw new Error("Runner leaderboard unavailable");
    return (data ?? []) as RunnerToken[];
  };
  let leaders = await read();
  if (!leaders[0] || Date.now() - Date.parse(leaders[0].updated_at) > 5 * 60_000) {
    try {
      const rows: MarketRow[] = [];
      for (const page of [1, 2]) rows.push(...await cgFetch<MarketRow[]>(`/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&sparkline=false&price_change_percentage=24h&page=${page}`, 5 * 60_000));
      const unique = [...new Map(rows.map(r => [r.id, r])).values()];
      const ranked = unique.filter(r => r.price_change_percentage_24h != null && (r.total_volume ?? 0) >= 500_000 && (r.market_cap ?? 0) >= 5_000_000).sort((a, b) => b.price_change_percentage_24h! - a.price_change_percentage_24h!);
      const ranks = new Map(ranked.map((r, i) => [r.id, i + 1]));
      if (unique.length) {
        const now = new Date().toISOString();
        const { error } = await db.from("market_tokens").upsert(unique.map(r => ({ id: r.id, symbol: r.symbol.toUpperCase(), name: r.name, image: r.image ?? "", price: r.current_price, market_cap: r.market_cap, total_volume: r.total_volume, chg_24h: r.price_change_percentage_24h, rank: ranks.get(r.id) ?? null, updated_at: now })), { onConflict: "id" });
        if (error) throw error;
        await db.from("market_tokens").update({ rank: null }).lt("updated_at", now).not("rank", "is", null);
        leaders = await read();
      }
    } catch { /* Never rotate on stale ranking after a provider failure. */ }
  }
  return leaders.filter(t => Date.now() - Date.parse(t.updated_at) <= 15 * 60_000);
}

/** A persisted outbox retries the SAME id, and no further rotation is prepared until acknowledged. */
export async function runRunnerAlerts(db: any, alerts: RunnerAlert[]): Promise<number> {
  if (!alerts.length) return 0;
  const leaders = await runnerLeaders(db);
  const deadline = Date.now() + 20_000;
  type Series = NonNullable<Awaited<ReturnType<typeof loadSeries>>>;
  const series = new Map<string, Series | null>();
  const getSeries = async (id: string, days: string) => {
    const key = `${id}:${days}`;
    if (!series.has(key)) series.set(key, await loadSeries(db, id, days, { refresh: Date.now() < deadline }));
    return series.get(key) ?? null;
  };
  let fired = 0;
  for (const alert of alerts) {
    if (Date.now() > deadline) break;
    const lease = crypto.randomUUID();
    const { data, error } = await db.rpc("claim_runner_v1", { _alert: alert.id, _lease: lease });
    if (error || !data) continue;
    const position = data as RunnerPosition;
    try {
      let pending = position.pending;
      if (!pending) {
        const tf = TIMEFRAMES.find(t => t.k === alert.timeframe);
        const keys = alertSignalKeys(alert.kind, alert.config);
        if (!tf || !keys.length || !leaders.length) continue;
        const now = Math.floor(Date.now() / 1000), days = String(tf.days);
        const pairCandles = async (a: string, b: string) => {
          const sa = await getSeries(a, days), sb = await getSeries(b, days);
          return sa && sb ? buildRatio(sa, sb, tf.bucket).filter(c => c.time + tf.bucket <= now) : [];
        };
        const atr = alertTrailingStop(alert.config);
        let exitReason: string | null = position.exit_reason ?? null;
        let holdingStop = position.stop_ratio;
        if (position.reference_id && position.entry_time != null) {
          const heldCandles = await pairCandles(position.current_id, position.reference_id);
          const last = heldCandles.at(-1);
          if (!last || now - (last.time + tf.bucket) > tf.bucket * 2) continue;
          const held = runnerHoldingState(heldCandles, keys, atr, position);
          holdingStop = held.stop;
          exitReason = held.reason;
          await db.from("runner_positions").update({ last_checked_time: held.checked, exit_reason: held.reason, stop_ratio: holdingStop }).eq("alert_id", alert.id).eq("lease_token", lease);
        }
        const target = runnerTarget(leaders, position.current_id, exitReason != null);
        if (!target) {
          await db.rpc("stage_runner_v1", { _alert: alert.id, _lease: lease, _payload: null, _blocked: position.blocked_key, _stop: holdingStop });
          continue;
        }
        const candles = await pairCandles(target.id, position.current_id);
        const last = candles.at(-1);
        if (!last || !runnerConfirmation(candles, keys, tf.bucket, now)) {
          await db.rpc("stage_runner_v1", { _alert: alert.id, _lease: lease, _payload: null, _blocked: position.blocked_key, _stop: holdingStop });
          continue;
        }
        const decision = runnerDecisionKey(target.id, position.current_id, last.time);
        if (decision === position.blocked_key) continue;
        const pair = { id: alert.id, token_a: target.id, symbol_a: target.symbol, token_b: position.current_id, symbol_b: position.current_symbol, timeframe: alert.timeframe };
        const assets = await resolveAssets(pair);
        if (!assets.resolved || !assets.a.chains.length || !assets.b.chains.length) continue;
        const chartUrl = `https://trenchview.app/app?a=${encodeURIComponent(target.id)}&b=${encodeURIComponent(position.current_id)}`;
        const message = `Trending runner: ROTATE $${position.current_symbol.toUpperCase()} → $${target.symbol.toUpperCase()}. ${exitReason ? `Current runner ${exitReason.replaceAll("_", " ")}; ` : "New leaderboard leader; "}the replacement is rising against your holding and all selected indicators agree. Confirm the completed swap before the next rotation.`;
        pending = {
          ...signalPayload({ id: crypto.randomUUID(), alert: pair, assets, signal: "rotate", previousState: "holding", state: "rotation_pending", keys, trailingStop: atr, stopRatio: runnerEntryStop(candles, atr), pct: null, candles, message, chartUrl, firedAt: new Date().toISOString() }),
          kind: "trending_runner",
          rotation: { reason: exitReason ?? "leader_changed", leader_rank: target.rank, leader_change_24h_pct: target.chg_24h, decision_key: decision, entry_candle_time: last.time, requires_acknowledgement: true, holding_is_agent_reported: true, expires_at: new Date((last.time + tf.bucket * 3) * 1000).toISOString() },
        };
        const staged = await db.rpc("stage_runner_v1", { _alert: alert.id, _lease: lease, _payload: pending, _blocked: decision, _stop: holdingStop });
        if (staged.error || staged.data !== true) continue;
        fired++;
      }
      // Receipt alone never updates current_id. The agent confirms execution through MCP.
      // Match the persisted outbox's exact message, including legacy delivery receipts.
      // Only receipts since this signal's creation count, not an older identical route.
      const message = `${String(pending["message"])}\n\nOpen the chart: ${String(pending["chart_url"])}`;
      const channels = { email: alert.notify_email, telegram: alert.notify_telegram, webhook: alert.notify_webhook };
      await Promise.all((Object.keys(channels) as Array<keyof typeof channels>).map(async channel => {
        if (!channels[channel]) return;
        const { data: receipts, error: receiptError } = await db.from("alert_deliveries")
          .select("id").eq("user_id", alert.user_id).eq("alert_id", alert.id)
          .eq("message", message).eq("channel", channel).eq("ok", true)
          .gte("created_at", String(pending!["timestamp"])).limit(1);
        if (receiptError) throw new Error("Runner delivery receipts unavailable");
        if (receipts?.length) channels[channel] = false;
      }));
      if (channels.email || channels.telegram || channels.webhook) {
        await deliver(db, { userId: alert.user_id, alertId: alert.id, message, ...channels, emailTo: alert.notify_email_address, payload: pending as { id: string; timestamp: string }, subject: "TrenchView — Trending runner rotation" });
      }
    } catch (error) { console.error("runner alert check failed", alert.id, error); }
    finally {
      await db.from("runner_positions").update({ lease_token: null, lease_until: null }).eq("alert_id", alert.id).eq("lease_token", lease);
    }
  }
  return fired;
}