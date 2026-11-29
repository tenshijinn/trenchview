import { describe, expect, it } from "vitest";
import { INDICATOR_PREFERENCES_KEY, readIndicatorPreferences, saveIndicatorPreferences } from "./indicator-preferences";

function memoryStorage(initial: string | null = null) {
  const entries = new Map<string, string>();
  if (initial !== null) entries.set(INDICATOR_PREFERENCES_KEY, initial);
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => { entries.set(key, value); },
  };
}

describe("last-used indicators", () => {
  it("restores the last active combination on a return visit", () => {
    const storage = memoryStorage();
    saveIndicatorPreferences(storage, ["ema", "usd-anchor", "rsi"]);
    expect(readIndicatorPreferences(storage, ["ema", "usd-anchor", "rsi"])).toEqual(["ema", "usd-anchor", "rsi"]);
  });

  it("remembers turning every indicator off", () => {
    const storage = memoryStorage('["ema"]');
    saveIndicatorPreferences(storage, []);
    expect(readIndicatorPreferences(storage, ["ema"])).toEqual([]);
  });

  it("ignores obsolete, duplicate and invalid indicator IDs", () => {
    expect(readIndicatorPreferences(memoryStorage('["ema","removed",4,"ema","rsi"]'), ["ema", "rsi"])).toEqual(["ema", "rsi"]);
  });

  it("handles malformed or blocked storage without breaking chart controls", () => {
    expect(readIndicatorPreferences(memoryStorage("broken"), ["ema"])).toEqual([]);
    const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
    expect(readIndicatorPreferences(blocked, ["ema"])).toEqual([]);
    expect(() => saveIndicatorPreferences(blocked, ["ema"])).not.toThrow();
  });
});