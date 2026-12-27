import { expect, test } from "vitest";
import { runnerTarget, runnerConfirmation, runnerHoldingState, runnerEntryStop, runnerDecisionKey, type RunnerPosition } from "./runner-rotation";
import { signalPayload } from "./alert-webhook";

const token = (id: string, rank: number, chg = 10) => ({ id, symbol: id.toUpperCase(), rank, chg_24h: chg, updated_at: new Date().toISOString() });
const candles = Array.from({ length: 220 }, (_, i) => ({ time: i * 3600, open: 10 + i, high: 11 + i, low: 9 + i, close: 10 + i, volume: 1, usdA: 10 + i, usdB: 1 }));
const position: RunnerPosition = { alert_id: "a", user_id: "u", current_id: "bonk", current_symbol: "BONK", reference_id: "wif", reference_symbol: "WIF", entry_time: candles[210]!.time, last_checked_time: candles[210]!.time, stop_ratio: 210, pending: null, blocked_key: null };

test("jump from BONK to new leader WIF, without a USDC exit", () => {
  expect(runnerTarget([token("wif", 1), token("bonk", 2)], "bonk", false)?.id).toBe("wif");
});
test("keep holding the leader until a stop or indicator exit", () => {
  expect(runnerTarget([token("bonk", 1), token("wif", 2)], "bonk", false)).toBeNull();
  expect(runnerTarget([token("bonk", 1), token("wif", 2)], "bonk", true)?.id).toBe("wif");
});
test("no rising replacement means no forced swap into USDC or a falling token", () => {
  expect(runnerTarget([token("wif", 1, -2)], "bonk", true)).toBeNull();
  expect(runnerTarget([token("usd-coin", 1, 0.1)], "bonk", true)).toBeNull();
});
test("a runner must rise against the holding and all selected indicators must agree", () => {
  const now = 220 * 3600;
  expect(runnerConfirmation(candles, ["ema", "rsi"], 3600, now)).toBe(true);
  const falling = candles.map(c => ({ ...c, close: 300 - c.close }));
  expect(runnerConfirmation(falling, ["ema"], 3600, now)).toBe(false);
  expect(runnerConfirmation(candles, ["ema", "vwap"], 3600, now)).toBe(false);
});
test("stale, unclosed and short histories never cause a rotation", () => {
  expect(runnerConfirmation(candles, ["ema"], 3600, 224 * 3600)).toBe(false);
  expect(runnerConfirmation(candles, ["ema"], 3600, 219 * 3600)).toBe(false);
  expect(runnerConfirmation(candles.slice(-100), ["sma"], 3600, 220 * 3600)).toBe(false);
});
test("a trailing stop ratchets upward and is not retrospectively applied", () => {
  const first = runnerHoldingState(candles, ["ema"], 2, position);
  expect(first.reason).toBeNull();
  expect(first.stop).toBeGreaterThan(position.stop_ratio!);
  const repeated = runnerHoldingState(candles, ["ema"], 2, { ...position, stop_ratio: first.stop, last_checked_time: first.checked });
  expect(repeated.reason).toBeNull();
  expect(repeated.stop).toBe(first.stop);
  const hit = [...candles, { ...candles.at(-1)!, time: 220 * 3600, low: first.stop! - 1 }];
  expect(runnerHoldingState(hit, ["ema"], 2, { ...position, stop_ratio: first.stop, last_checked_time: first.checked }).reason).toBe("stop_hit");
  expect(runnerEntryStop(candles, 0)).toBeNull();
  expect(runnerHoldingState(candles, ["ema"], 2, { ...position, exit_reason: "stop_hit" }).reason).toBe("stop_hit");
});
test("rotation documents explicitly sell the held runner and buy the candidate", () => {
  const asset = (id: string) => ({ id, symbol: id.toUpperCase(), chains: [{ chain: "solana", family: "solana" as const, chain_id: null, contract: id, native: false, decimals: 6 }] });
  const p = signalPayload({ id: "evt", alert: { id: "a", token_a: "wif", token_b: "bonk", symbol_a: "WIF", symbol_b: "BONK", timeframe: "1h" }, signal: "rotate", previousState: "holding", state: "rotation_pending", keys: ["ema"], trailingStop: 2, stopRatio: 225, pct: null, candles, message: "Rotate", chartUrl: "https://trenchview.app/app", firedAt: new Date().toISOString(), assets: { a: asset("wif"), b: asset("bonk"), resolved: true } });
  expect(p.action).toBe("ROTATE");
  expect(p.trade?.sell.id).toBe("bonk");
  expect(p.trade?.buy.id).toBe("wif");
  expect(runnerDecisionKey("wif", "bonk", 1)).toBe("wif:bonk:1");
});