import { expect, test, vi } from "vitest";
import { coinGeckoId, historyKeys } from "./market-sources";
import { selectMarketHistory } from "./select-market-history.server";
import { hyperliquidId, parseHyperCandles } from "./hyperliquid.server";

test("history tries Binance then Hyperliquid then CoinGecko, never CMC", async () => {
  const calls: string[] = [];
  const feeds = {
    binance: async () => { calls.push("binance"); return null; },
    hyperliquid: async () => { calls.push("hyperliquid"); return { prices: [] }; },
    coingecko: async () => { calls.push("coingecko"); return { prices: [[1000, 5] as [number, number]] }; },
  };
  expect((await selectMarketHistory(false, feeds))?.source).toBe("coingecko");
  expect(calls).toEqual(["binance", "hyperliquid", "coingecko"]);
  expect(historyKeys("365")).toEqual(["feed-v2:binance:365", "feed-v2:hyperliquid:365", "feed-v2:coingecko:365"]);
});
test("native HIP-3 assets never use a same-ticker Binance or CoinGecko asset", async () => {
  const binance = vi.fn(), coingecko = vi.fn();
  expect(await selectMarketHistory(true, { binance, coingecko, hyperliquid: async () => ({ prices: [] }) })).toBeNull();
  expect(binance).not.toHaveBeenCalled();
  expect(coingecko).not.toHaveBeenCalled();
  expect(hyperliquidId("perp", "xyz:ANT")).not.toBe(hyperliquidId("perp", "cash:ANT"));
});
test("known CMC slug uses exact CoinGecko identity without changing synthetic IDs", () => {
  expect(coinGeckoId("momentum-token")).toBe("momentum-3");
  expect(coinGeckoId("stonk-fun")).toBe("stonk-3");
  expect(coinGeckoId("amd-xstock")).toBe("amd-xstock");
});
test("Hyperliquid closes use actual timestamps and reject other instruments", () => {
  expect(parseHyperCandles([
    { t: 0, T: 299999, s: "xyz:ANT", c: "80", v: "2" },
    { t: 0, T: 299999, s: "cash:ANT", c: "99", v: "2" },
  ], "xyz:ANT", 400000).prices).toEqual([[300000, 80]]);
});
test("call history never uses a candle that closes after the publication timestamp", () => {
  expect(parseHyperCandles([{ t: 0, T: 299999, s: "xyz:ANT", c: "80", v: "2" }], "xyz:ANT", 150000).prices).toEqual([]);
});