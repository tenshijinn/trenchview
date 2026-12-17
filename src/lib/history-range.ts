/** Chart history ranges (client-safe). "Auto" is the absence of a range: each timeframe's own default window. */
export type HistoryRange = { k: string; label: string; days: number | "max"; deep: boolean };

/** `deep` ranges need the extended-history feed and are offered in Tyranno Trenches mode only. */
export const HISTORY_RANGES: HistoryRange[] = [
  { k: "1m", label: "1M", days: 30, deep: false },
  { k: "3m", label: "3M", days: 90, deep: false },
  { k: "6m", label: "6M", days: 180, deep: false },
  { k: "1y", label: "1Y", days: 365, deep: false },
  { k: "2y", label: "2Y", days: 730, deep: false },
  { k: "5y", label: "5Y", days: 1825, deep: true },
  { k: "all", label: "All", days: "max", deep: true },
];

export const DEFAULT_HISTORY_RANGE = "2y";
export const HISTORY_RANGE_STORAGE_KEY = "tv-history-range";
type RangeStorage = Pick<Storage, "getItem" | "setItem">;

/** Keep the preferred range independent of the current candle size and mode. */
export function readHistoryRange(storage: RangeStorage): string | null {
  try {
    const key = storage.getItem(HISTORY_RANGE_STORAGE_KEY);
    if (key === "auto") return null;
    return HISTORY_RANGES.some((range) => range.k === key) ? key : DEFAULT_HISTORY_RANGE;
  } catch {
    return DEFAULT_HISTORY_RANGE;
  }
}

export function saveHistoryRange(storage: RangeStorage, key: string | null): void {
  try {
    storage.setItem(HISTORY_RANGE_STORAGE_KEY, key ?? "auto");
  } catch {
    // History controls remain usable when browser storage is blocked.
  }
}

/** Longest window the price feeds serve at a fine enough interval for this candle size. */
export function maxRangeDays(bucketSec: number): number {
  if (bucketSec < 3600) return 1;
  if (bucketSec < 14400) return 30;
  if (bucketSec < 86400) return 90;
  return Infinity;
}

export function rangeAllowed(range: HistoryRange, bucketSec: number, deep: boolean): boolean {
  if (range.deep && !deep) return false;
  return range.days === "max" ? bucketSec >= 86400 : range.days <= maxRangeDays(bucketSec);
}

/** The range for a key, or null (Auto) when it is unknown or not offered for this candle size and mode. */
export function resolveRange(key: string | null | undefined, bucketSec: number, deep: boolean): HistoryRange | null {
  const range = HISTORY_RANGES.find((r) => r.k === key);
  return range && rangeAllowed(range, bucketSec, deep) ? range : null;
}

/** Which stored history window to load for a range; ranges reuse the windows timeframes already cache. */
export function rangeFetchDays(range: HistoryRange, bucketSec: number): string {
  if (range.days === "max" || range.days > 730) return "max";
  if (bucketSec < 86400) return range.days <= 30 ? "30" : "90";
  return range.days <= 365 ? "365" : "730";
}

/** Keep only candles inside the range; feeds can return more bars than the window asked for. */
export function sliceToRange<T extends { time: number }>(candles: T[], range: HistoryRange | null, nowSec: number): T[] {
  if (!range || range.days === "max") return candles;
  const cutoff = nowSec - range.days * 86400;
  return candles.filter((c) => c.time >= cutoff);
}
