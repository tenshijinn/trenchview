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
  const receipts: Array<{ id: string; user_id: string; alert_id: string; message: string; channel: string; ok: boolean; created_at: string }> = [];
  let receiptError = false;
  const db = {
    from(table: string) {
      let update: Record<string, unknown> | null = null;
      const filters: Record<string, unknown> = {};
      let since = "";
      const query: any = {
        select: () => query, not: () => query, gt: () => query, order: () => query, limit: () => query,
        eq: (key: string, value: unknown) => { filters[key] = value; return query; },
        gte: (_key: string, value: string) => { since = value; return query; },
        update: (value: Record<string, unknown>) => { update = value; return query; },
        then: (resolve: (value: unknown) => void) => {
          if (table === "runner_positions" && update) Object.assign(state, update);
          resolve({ data: table === "market_tokens" ? leaders : table === "alert_deliveries" ? receipts.filter(row => Object.entries(filters).every(([key, value]) => row[key as keyof typeof row] === value) && row.created_at >= since).slice(0, 1) : null, error: table === "alert_deliveries" && receiptError ? { message: "unavailable" } : null });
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
  const receipt = (channel: string, ok = true, created_at = new Date(NOW).toISOString()) => {
    const pending = state["pending"];
    receipts.push({ id: crypto.randomUUID(), user_id: "u", alert_id: "a", channel, ok, created_at, message: `${pending["message"]}\n\nOpen the chart: ${pending["chart_url"]}` });
  };
  return { db, state, history, leaders, receipt, failReceipts: () => { receiptError = true; } };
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
test("accepted webhook is not resent while execution is still pending", async () => {
  const f = fixture(); await runRunnerAlerts(f.db, [alert]);
  const id = f.state["pending"]["id"];
  f.receipt("webhook");
  await runRunnerAlerts(f.db, [alert]);
  expect(deliver).toHaveBeenCalledOnce();
  expect(f.state["pending"]["id"]).toBe(id);
  expect(f.state["current_id"]).toBe("solana");
});
test("only failed channels retry, without repeating accepted Telegram or email", async () => {
  const f = fixture(); const all = { ...alert, notify_email: true, notify_telegram: true };
  await runRunnerAlerts(f.db, [all]);
  f.receipt("telegram"); f.receipt("email"); f.receipt("webhook", false);
  await runRunnerAlerts(f.db, [all]);
  expect(deliver).toHaveBeenLastCalledWith(f.db, expect.objectContaining({ email: false, telegram: false, webhook: true, payload: expect.objectContaining({ id: f.state["pending"]["id"] }) }));
  f.receipt("webhook");
  await runRunnerAlerts(f.db, [all]);
  expect(deliver).toHaveBeenCalledTimes(2);
});
test("older identical-route receipts do not suppress a new signal", async () => {
  const f = fixture(); await runRunnerAlerts(f.db, [alert]);
  f.receipt("webhook", true, new Date(NOW - 60_000).toISOString());
  await runRunnerAlerts(f.db, [alert]);
  expect(deliver).toHaveBeenCalledTimes(2);
});
test("receipt lookup failure does not risk resending an accepted signal", async () => {
  const f = fixture(); await runRunnerAlerts(f.db, [alert]);
  f.failReceipts();
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  await runRunnerAlerts(f.db, [alert]);
  expect(deliver).toHaveBeenCalledOnce();
  expect(f.state["pending"]).not.toBeNull();
  expect(f.state["lease_token"]).toBeNull();
  log.mockRestore();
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