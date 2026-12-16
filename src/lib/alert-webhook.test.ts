import { expect, test } from "vitest";
import { checkWebhookUrl, signalPayload, signBody, testPayload, webhookHeaders } from "./alert-webhook";
import { minAlertCandles } from "./alert-series";
import { SIGNAL_KEYS } from "./backtest";
import { TIMEFRAMES } from "./market";
import { signalsInput } from "./mcp/strategy-input";
import { timeframeInput } from "./mcp/pair-candles";

const bar = (i: number, v: number) => ({ time: i * 3600, open: v, high: v + 0.5, low: v - 0.5, close: v, volume: 1, usdA: v * 2, usdB: 2 });
const rally = () => {
  const c = Array.from({ length: 80 }, (_, i) => bar(i, 200 - i));
  for (let i = 0; i < 30; i++) c.push(bar(80 + i, 121 + i * 3));
  return c;
};

test("a webhook address must be a public https address", () => {
  expect(checkWebhookUrl("https://agent.example.com/webhook/trenchview")).toEqual({
    ok: true,
    url: "https://agent.example.com/webhook/trenchview",
  });
  for (const bad of [
    "http://agent.example.com/hook",
    "https://localhost/hook",
    "https://127.0.0.1/hook",
    "https://10.0.0.5/hook",
    "https://192.168.1.20:8644/hook",
    "https://172.20.1.1/hook",
    "https://169.254.169.254/latest",
    "https://[::1]/hook",
    "https://printer.local/hook",
    "https://intranet/hook",
    "https://user:pass@agent.example.com/hook",
    "not a url",
  ]) {
    expect(checkWebhookUrl(bad).ok, bad).toBe(false);
  }
});

test("deliveries are signed with HMAC-SHA256 of the exact body", async () => {
  // RFC 4231 style known answer for key "key" and this message.
  expect(await signBody("key", "The quick brown fox jumps over the lazy dog")).toBe(
    "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8",
  );
  const payload = { id: "abc", timestamp: "2026-12-10T00:00:00.000Z" };
  const body = JSON.stringify(payload);
  const signed = await webhookHeaders(payload, body, "super-secret");
  const hex = await signBody("super-secret", body);
  expect(signed["x-hub-signature-256"]).toBe(`sha256=${hex}`);
  expect(signed["x-webhook-signature"]).toBe(hex);
  expect((await webhookHeaders(payload, body, null))["x-hub-signature-256"]).toBeUndefined();
});

test("a buy signal carries the pair, timeframe, prices, trailing stop, indicator states and backtest", () => {
  const candles = rally();
  const p = signalPayload({
    id: "evt-1",
    alert: { id: "alert-1", token_a: "solana", token_b: "bitcoin", symbol_a: "sol", symbol_b: "btc", timeframe: "4h" },
    signal: "buy",
    previousState: "flat",
    state: "long",
    keys: ["rsi", "macd"],
    trailingStop: 2,
    stopRatio: 190.123456789,
    pct: null,
    candles,
    message: "SOL / BTC: buy",
    chartUrl: "https://trenchview.app/app?a=solana&b=bitcoin",
    firedAt: "2026-12-10T00:00:00.000Z",
  });
  expect(p).toMatchObject({
    event_type: "alert",
    test: false,
    signal: "buy",
    direction: "long",
    pair: "SOL/BTC",
    timeframe: "4h",
    indicator: "RSI 14 + MACD",
    kind: "signals",
    ratio: 208,
    usd_a: 416,
    usd_b: 2,
    trailing_stop: "basic",
    trailing_stop_atr: 2,
    trailing_stop_ratio: 190.12346,
    indicators: [
      { key: "rsi", long: true },
      { key: "macd", long: true },
    ],
  });
  expect(p.backtest?.trades).toBeGreaterThan(0);
  expect(p.comparison.candles).toBe(110);
});

test("a ratio-move signal names its threshold and a test delivery is marked as a test", () => {
  const p = signalPayload({
    id: "evt-2",
    alert: { id: "a", token_a: "x", token_b: "y", symbol_a: "X", symbol_b: "Y", timeframe: "1M" },
    signal: "move_down",
    previousState: "flat",
    state: "down",
    keys: [],
    trailingStop: false,
    stopRatio: null,
    pct: 7.5,
    candles: rally(),
    message: "m",
    chartUrl: "u",
    firedAt: "t",
  });
  expect(p).toMatchObject({ kind: "ratio_move", direction: "down", move_threshold_pct: 7.5, backtest: null, trailing_stop: "off" });
  expect(testPayload("id", "t", "u")).toMatchObject({ test: true, signal: "test", event_type: "alert" });
});

test("agent tools accept every chart timeframe and every chart indicator", () => {
  for (const tf of TIMEFRAMES) expect(timeframeInput("1d").parse(tf.k)).toBe(tf.k);
  expect(signalsInput(SIGNAL_KEYS.length).parse(SIGNAL_KEYS)).toEqual(SIGNAL_KEYS);
  expect(() => signalsInput(5).parse(["not-an-indicator"])).toThrow();
});

test("monthly alerts run on two years of history: 24 candles are enough", () => {
  expect(minAlertCandles("signals")).toBeLessThanOrEqual(24);
  expect(minAlertCandles("ratio_move")).toBe(2);
});

test("a buy swaps token B into token A and a stop swaps back, with exact contracts", async () => {
  const { tokenChains, tradeLeg } = await import("./token-contracts");
  const jup = {
    id: "jupiter-exchange-solana",
    platforms: { solana: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },
    detail_platforms: { solana: { decimal_place: 6 } },
  };
  const a = { id: jup.id, symbol: "JUP", chains: tokenChains(jup, jup.id) };
  const b = { id: "solana", symbol: "SOL", chains: tokenChains({ id: "solana", platforms: {} }, "solana") };
  const buy = tradeLeg("buy", a, b, true)!;
  expect(buy).toMatchObject({ action: "BUY", route: "SWAP", cross_chain: false, executable: true });
  expect(buy.sell).toMatchObject({ role: "token_b", id: "solana" });
  expect(buy.buy).toMatchObject({ role: "token_a", id: jup.id });
  expect(buy.shared_chain).toMatchObject({
    chain: "solana",
    sell_contract: "So11111111111111111111111111111111111111112",
    buy_contract: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    sell_decimals: 9,
    buy_decimals: 6,
  });
  for (const s of ["exit", "stop_hit"]) {
    const sell = tradeLeg(s, a, b, true)!;
    expect(sell.action).toBe("SELL");
    expect(sell.sell.id).toBe(jup.id);
    expect(sell.buy.id).toBe("solana");
  }
  expect(tradeLeg("move_up", a, b, true)).toBeNull();
});

test("tokens on different chains ask for a bridge, and unknown tokens are never tradable", async () => {
  const { tokenChains, tradeLeg } = await import("./token-contracts");
  const baseToken = { id: "brett", platforms: { base: "0x532f27101965dd16442E59d40670FaF5eBB142E4" }, detail_platforms: { base: { decimal_place: 18 } } };
  const a = { id: "brett", symbol: "BRETT", chains: tokenChains(baseToken, "brett") };
  const sol = { id: "solana", symbol: "SOL", chains: tokenChains({ id: "solana" }, "solana") };
  expect(a.chains[0]).toMatchObject({ chain: "base", chain_id: 8453, family: "evm", decimals: 18 });
  expect(tradeLeg("buy", a, sol, true)).toMatchObject({ route: "BRIDGE_AND_SWAP", cross_chain: true, shared_chain: null, executable: true });
  // A listing fetched for another ID, or an exchange instrument, gives no addresses.
  expect(tokenChains(baseToken, "brett-2")).toEqual([]);
  expect(tokenChains({ id: "hl:BTC" }, "hl:BTC")).toEqual([]);
  const unknown = { id: "x", symbol: "X", chains: [] };
  expect(tradeLeg("buy", unknown, sol, false)).toMatchObject({ executable: false, route: null, cross_chain: null, addresses_resolved: false });
});

test("the test delivery shows a complete sample trade", () => {
  const p = testPayload("id", "t", "u");
  expect(p.action).toBe("BUY");
  expect(p.trade).toMatchObject({ route: "SWAP", executable: true });
  expect(p.trade?.sell.id).toBe("usd-coin");
});
