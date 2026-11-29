export const INDICATOR_PREFERENCES_KEY = "tv-active-indicators:v1";

type PreferenceStorage = Pick<Storage, "getItem" | "setItem">;

export function readIndicatorPreferences(storage: PreferenceStorage, supported: readonly string[]): string[] {
  try {
    const saved: unknown = JSON.parse(storage.getItem(INDICATOR_PREFERENCES_KEY) ?? "[]");
    if (!Array.isArray(saved)) return [];
    return [...new Set(saved.filter((key): key is string => typeof key === "string" && supported.includes(key)))];
  } catch {
    return [];
  }
}

export function saveIndicatorPreferences(storage: PreferenceStorage, active: readonly string[]): void {
  try {
    storage.setItem(INDICATOR_PREFERENCES_KEY, JSON.stringify(active));
  } catch {
    // Chart controls must remain usable when browser storage is unavailable.
  }
}