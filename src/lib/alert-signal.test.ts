import { expect, test } from "vitest";
import { alertLabel, alertSignalKeys, alertState, alertTransition, cleanSignals } from "./alert-signal";

const bar = (i: number, v: number, low = v - 0.5) => ({ time: i * 300, open: v, high: v + 0.5, low, close: v, volume: 1 });
/** 80 falling candles then a steady climb: RSI and MACD both turn long near the end. */
const rally = (extra: ReturnType<typeof bar>[] = []) => {
  const c = Array.from({ length: 80 }, (_, i) => bar(i, 200 - i));
  for (let i = 0; i < 30; i++) c.push(bar(80 + i, 121 + i * 3));
  return [...c, ...extra.map((x, i) => ({ ...x, time: (110 + i) * 300 }))];
};

test("an alert combines at most 5 indicators and ignores unknown ones", () => {
  expect(cleanSignals(["rsi", "ema", "rsi", "nope"])).toEqual(["ema", "rsi"]);
  expect(cleanSignals(["ema", "sma", "bb", "supertrend", "vwap", "rsi", "macd"])).toHaveLength(5);
});

test("alerts saved before combining still watch their single indicator", () => {
  expect(alertSignalKeys("ema_cross", {})).toEqual(["ema"]);
  expect(alertSignalKeys("sma200", {})).toEqual(["sma"]);
  expect(alertSignalKeys("bollinger", {})).toEqual(["bb"]);
  expect(alertSignalKeys("ratio_move", { pct: 10 })).toEqual([]);
  expect(alertLabel("signals", { signals: ["rsi", "macd"], trailingStop: true })).toBe("RSI 14 + MACD · Tight trailing stop");
});

test("combined alert is a buy only when every chosen indicator agrees", () => {
  const c = rally();
  expect(alertState(c, ["rsi"], false).state).toBe("long");
  expect(alertState(c, ["rsi", "macd"], false).state).toBe("long");
  // Price is still far below its 200-candle average, so adding SMA 200 blocks the buy.
  expect(alertState(c, ["rsi", "macd", "sma"], false).state).toBe("flat");
});

test("trailing stop: a drop to the stop reads stopped while the indicators still say buy", () => {
  const up = rally();
  const live = alertState(up, ["rsi"], true);
  expect(live.state).toBe("long");
  expect(live.stop).not.toBeNull();
  expect(live.stop!).toBeLessThan(up.at(-1)!.close);
  // One candle dips through the stop but closes back up, so RSI stays above 50.
  const dipped = rally([bar(0, 211, live.stop! - 1)]);
  expect(alertState(dipped, ["rsi"], false).state).toBe("long");
  expect(alertState(dipped, ["rsi"], true).state).toBe("stopped");
});

test("messages: buy, stop hit, ended; no buy straight after a stop, nothing on the first check", () => {
  expect(alertTransition(null, "long")).toEqual({ state: "long", notify: null });
  expect(alertTransition("flat", "long")).toEqual({ state: "long", notify: "buy" });
  expect(alertTransition("long", "stopped")).toEqual({ state: "stopped", notify: "stopped" });
  expect(alertTransition("long", "flat")).toEqual({ state: "flat", notify: "ended" });
  expect(alertTransition("stopped", "long")).toEqual({ state: "stopped", notify: null });
  expect(alertTransition("stopped", "flat")).toEqual({ state: "flat", notify: null });
  expect(alertTransition("long", "long")).toEqual({ state: "long", notify: null });
});
