import { counted } from "./api-usage.server";
import type { Series } from "./market";

/** Public Binance market-data mirror (not geo-blocked like api.binance.com). */
const BINANCE = "https://data-api.binance.vision/api/v3";

/** Finest Binance interval that covers each TrenchView history window. */
export function binanceInterval(days: string): string {
  const d = days === "max" ? 730 : Number(days);
  if (d <= 1) return "5m";
  if (d <= 30) return "1h";
  if (d <= 90) return "4h";
  return "1d";
}

type Kline = [number, string, string, string, string, string, number, string, ...unknown[]];

export function parseKlines(rows: unknown): Series {
  if (!Array.isArray(rows)) throw new Error("Unexpected Binance response");
  const prices: [number, number][] = [];
  const volumes: [number, number][] = [];
  for (const row of rows as Kline[]) {
    const close = Number(row[4]);
    const time = Number(row[6]) + 1; // close time → candle end
    const vol = Number(row[7]);
    if (!Number.isFinite(close) || close <= 0 || !Number.isFinite(time)) continue;
    prices.push([time, close]);
    if (Number.isFinite(vol)) volumes.push([time, vol]);
  }
  return { prices, volumes };
}

/** Binance pairs share tickers across unrelated coins, so require a matching reference price. */
export function priceMatches(binanceLast: number, reference: number | null, tolerance = 0.15): boolean {
  if (reference == null || !(reference > 0)) return false;
  return Math.abs(binanceLast / reference - 1) <= tolerance;
}

export async function fetchBinanceHistory(
  symbol: string,
  days: string,
  reference: number | null,
): Promise<Series | null> {
  const s = symbol.trim().toUpperCase();
  if (!/^[A-Z0-9]{2,15}$/.test(s) || s === "USDT") return null;
  // 400 is Binance's normal answer for a pair it does not list.
  const res = await counted("binance", "klines", () => fetch(
    `${BINANCE}/klines?symbol=${s}USDT&interval=${binanceInterval(days)}&limit=1000`,
  ), [400]);
  if (!res.ok) return null; // pair not listed on Binance
  const series = parseKlines(await res.json());
  const last = series.prices?.at(-1)?.[1];
  if (!last || !priceMatches(last, reference)) return null;
  return series;
}
