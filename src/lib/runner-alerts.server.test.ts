import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { runRunnerAlerts, type RunnerAlert } from "./runner-alerts.server";
import { loadSeries, cgFetch } from "./market-feed.server";
import { resolveAssets } from "./token-contracts.server";
import { deliver } from "./notify.server";

vi.mock("./market-feed.server", () => ({ loadSeries: vi.fn(), cgFetch: vi.fn() }));
vi.mock("./token-contracts.server", () => ({ resolveAssets: vi.fn() }));
vi.mock("./notify.server", () => ({ deliver: vi.fn() }));
const NOW = Date.parse("2026-12-27T01:00:00Z");
const alert: RunnerAlert = { id: "a", user_id: "u", kind: "trending_runner", token_b: "solana", symbol_b: "SOL", timeframe: "1h", config: { signals: ["ema"], trailingStop: 2 }, notify_email: false, notify_telegram: false, notify_webhook: true, notify_email_address: null };
const asset = (id: string) => ({ id, symbol: id.toUpperCase(), chains: [{ chain: "solana", family: "solana" as const, chain_id: null, contract: id, native: false, decimals: 6 }] });

function fixture() {
  const state: Record<string, any> = { alert_id: "a", user_id: "u", current_id: "solana", current_symbol: "SOL", reference_id: null, reference_symbol: null, entry_time: null, pending: null, blocked_key: null, stop_ratio: null, last_checked_time: null };
  const leaders = [{ id: "bonk", symbol: "BONK", rank: 1, chg_24h: 12, updated_at: new Date(NOW).toISOString() }];
  const history: unknown[] = [];
  const db = {
    from(table: string) {
      let update: Record<string, unknown> | null = null;
      const query: any = {
        select: () => query, not: () => query, gt: () => query, order: () => query, limit: () => query, eq: () => query,
        update: (value: Record<string, unknown>) => { update = value; return query; },
        then: (resolve: (value: unknown) => void) => {
          if (table === "runner_positions" && update) Object.assign(state, update);
          resolve({ data: table === "market_tokens" ? leaders : null, error: null });
        },
      }; return query;
    },
    rpc: vi.fn(async (name: string, args: Record<string, any>) => {
      if (name === "claim_runner_v1") return { data: { ...state }, error: null };
      if (name === "stage_runner_v1") {
        state["pending"] = args["_payload"]; state["blocked_key"] = args["_blocked"]; state["stop_ratio"] = args["_stop"];
        if (args["_payload"]) history.push(args["_payload"]);
        return { data: true, error: null };
      }
      return { data: null, error: null };
    }),
  };
  return { db, state, history, leaders };
}

beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(NOW); vi.clearAllMocks();
  vi.mocked(loadSeries).mockImplementation(async (_db, id) => ({ prices: Array.from({ length: 220 }, (_, i) => [NOW - (220 - i) * 3600_000, id === "bonk" ? 10 + i : 1] as [number, number]), volumes: [], source: "coingecko" }));
  vi.mocked(cgFetch).mockRejectedValue(new Error("provider unavailable"));
  vi.mocked(resolveAssets).mockResolvedValue({ a: asset("bonk"), b: asset("solana"), resolved: true });
  vi.mocked(deliver).mockResolvedValue([{ channel: "webhook", ok: true, detail: null }]);
});
afterEach(() => vi.useRealTimers());

test("checker persists a ROTATE before delivery and receipt does not change holdings", async () => {
  const f = fixture();
  expect(await runRunnerAlerts(f.db, [alert])).toBe(1);
  expect(f.history).toHaveLength(1);
  expect(f.state["pending"]).toMatchObject({ kind: "trending_runner", signal: "rotate", action: "ROTATE", trade: { sell: { id: "solana" }, buy: { id: "bonk" } }, rotation: { requires_acknowledgement: true } });
  expect(f.state["current_id"]).toBe("solana");
  expect(deliver).toHaveBeenCalledOnce();
});
test("failed webhook retries use the same signal ID without preparing a second trade", async () => {
  const f = fixture();
  vi.mocked(deliver).mockResolvedValue([{ channel: "webhook", ok: false, detail: "unavailable" }]);
  await runRunnerAlerts(f.db, [alert]);
  const id = f.state["pending"]["id"];
  expect(await runRunnerAlerts(f.db, [alert])).toBe(0);
  expect(f.history).toHaveLength(1);
  expect(f.state["pending"]["id"]).toBe(id);
  expect(f.state["current_id"]).toBe("solana");
  expect(deliver).toHaveBeenCalledTimes(2);
});
test("a rejected decision cannot immediately re-fire on the same pair and candle", async () => {
  const f = fixture(); await runRunnerAlerts(f.db, [alert]);
  f.state["pending"] = null; // acknowledgement clears pending, retaining the decision key
  expect(await runRunnerAlerts(f.db, [alert])).toBe(0);
  expect(f.history).toHaveLength(1);
});
test("a confirmed holding that remains the leader is not rotated into a base token", async () => {
  const f = fixture(); f.state["current_id"] = "bonk";
  expect(await runRunnerAlerts(f.db, [alert])).toBe(0);
  expect(f.history).toHaveLength(0);
});
test("stale rankings and unresolved assets never emit an executable rotation", async () => {
  const f = fixture(); f.leaders[0]!.updated_at = new Date(NOW - 20 * 60_000).toISOString();
  expect(await runRunnerAlerts(f.db, [alert])).toBe(0);
  expect(deliver).not.toHaveBeenCalled();
  f.leaders[0]!.updated_at = new Date(NOW).toISOString();
  vi.mocked(resolveAssets).mockResolvedValue({ a: { ...asset("bonk"), chains: [] }, b: asset("solana"), resolved: false });
  expect(await runRunnerAlerts(f.db, [alert])).toBe(0);
  expect(deliver).not.toHaveBeenCalled();
});
test("an overlapping cron check cannot trade when another run owns the lease", async () => {
  const f = fixture(); f.db.rpc.mockResolvedValue({ data: null, error: null });
  expect(await runRunnerAlerts(f.db, [alert])).toBe(0);
  expect(deliver).not.toHaveBeenCalled();
});