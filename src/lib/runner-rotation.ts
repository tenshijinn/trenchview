import type { Candle } from "./indicators";
import { atrSeries, signalFor } from "./backtest";

export type RunnerToken = { id: string; symbol: string; rank: number; chg_24h: number; updated_at: string };
export type RunnerPosition = {
  alert_id: string; user_id: string; current_id: string; current_symbol: string;
  reference_id: string | null; reference_symbol: string | null;
  entry_time: number | null; stop_ratio: number | null; last_checked_time: number | null;
  pending: Record<string, unknown> | null; blocked_key: string | null;
  exit_reason?: string | null;
};

/** The leaderboard is a shortlist, not proof the candidate is beating the holding. */
export function runnerTarget(leaders: RunnerToken[], held: string, exiting: boolean): RunnerToken | null {
  // The owner explicitly excludes USDC as an automatic destination; use its exact listing ID, not a ticker.
  const positive = leaders.filter(t => t.chg_24h > 0 && t.id !== "usd-coin");
  if (!exiting && positive[0]?.id === held) return null;
  return positive.find(t => t.id !== held) ?? null;
}

/** Use closed, fresh A/B candles; a USD leaderboard alone never triggers a swap. */
export function runnerConfirmation(candles: Candle[], keys: string[], bucket: number, now: number): boolean {
  const last = candles.at(-1), previous = candles.at(-2);
  const needed = keys.includes("sma") ? 200 : 55;
  if (!last || !previous || !keys.length || candles.length < needed) return false;
  if (last.time + bucket > now || now - (last.time + bucket) > bucket * 2) return false;
  if (!(last.close > previous.close)) return false;
  return keys.every(key => signalFor(key, candles).at(-1) === true);
}

/** Stop starts at the rotation candle close, ratchets only, and applies next candle. */
export function runnerHoldingState(candles: Candle[], keys: string[], atr: number, position: RunnerPosition) {
  let stop = position.stop_ratio;
  let checked = Math.max(position.entry_time ?? 0, position.last_checked_time ?? 0);
  let stopped = position.exit_reason === "stop_hit";
  const atrs = atr ? atrSeries(candles) : [];
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i]!;
    if (c.time <= checked) continue;
    if (atr && stop != null && c.low <= stop) stopped = true;
    if (atr && !stopped && atrs[i] != null) stop = Math.max(stop ?? -Infinity, c.close - atrs[i]! * atr);
    checked = c.time;
  }
  const ended = position.exit_reason === "indicator_exit" || (keys.length > 0 && !keys.every(k => signalFor(k, candles).at(-1) === true));
  return { stop: atr ? stop : null, checked, reason: stopped ? "stop_hit" : ended ? "indicator_exit" : null };
}

export function runnerEntryStop(candles: Candle[], atr: number): number | null {
  const last = candles.at(-1), value = atr ? atrSeries(candles).at(-1) : null;
  return last && value != null ? last.close - value * atr : null;
}

export const runnerDecisionKey = (candidate: string, held: string, candle: number) => `${candidate}:${held}:${candle}`;