import { counted } from "./api-usage.server";
import type { Series, Token } from "./market";
import type { PerpStats } from "./hyperliquid-trade";
import { priceMatches } from "./binance-history.server";
import { delistedAssetIds, needsHyperliquidStatus } from "./asset-status";

type Context = { markPx: string; prevDayPx: string; dayNtlVlm: string; funding?: string; openInterest?: string; premium?: string };
type Instrument = Token & { coin: string; price: number; kind: "spot" | "perp" };
type PerpMeta = { universe: { name: string; isDelisted?: boolean; maxLeverage?: number }[] };
type SpotMeta = { tokens: { name: string; index: number; fullName?: string | null }[]; universe: { name: string; tokens: number[]; index: number }[] };
let catalog: { at: number; rows: Instrument[]; perps: Map<string, PerpStats> } | null = null;
let pending: Promise<Instrument[]> | null = null;

async function info<T>(body: unknown): Promise<T> {
  const kind = body && typeof body === "object" && "type" in body ? String((body as { type: unknown }).type) : "info";
  const response = await counted("hyperliquid", kind, () => fetch("https://api.hyperliquid.xyz/info", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(10000),
  }));
  if (!response.ok) throw new Error(`Hyperliquid market data unavailable (${response.status})`);
  return response.json() as Promise<T>;
}

export function hyperliquidId(kind: "spot" | "perp", coin: string): string {
  return `hl:${kind}:${coin}`;
}
function instrument(kind: "spot" | "perp", coin: string, symbol: string, name: string, ctx: Context): Instrument | null {
  const price = Number(ctx.markPx), previous = Number(ctx.prevDayPx);
  if (!(price > 0) || !Number.isFinite(price)) return null;
  return { id: hyperliquidId(kind, coin), coin, kind, symbol, name, image: "", price,
    chg: previous > 0 ? (price / previous - 1) * 100 : null,
    volume: Number(ctx.dayNtlVlm) || 0, mcap: null, source: "hyperliquid" };
}

/** Perp/spot/deployer identities remain separate even when their symbols match. */
export async function hyperliquidMarkets(): Promise<Instrument[]> {
  if (catalog && Date.now() - catalog.at < 5 * 60 * 1000) return catalog.rows;
  if (pending) return pending;
  pending = (async () => {
    const dexes = await info<({ name: string } | null)[]>({ type: "perpDexs" });
    const requests = await Promise.allSettled([
      info<[SpotMeta, Context[]]>({ type: "spotMetaAndAssetCtxs" }),
      ...dexes.map(dex => info<[PerpMeta, Context[]]>({ type: "metaAndAssetCtxs", dex: dex?.name ?? "" })),
    ]);
    const rows: Instrument[] = [];
    const perps = new Map<string, PerpStats>();
    const spotResult = requests[0];
    if (spotResult?.status === "fulfilled") {
      const [meta, contexts] = spotResult.value as [SpotMeta, Context[]];
      const tokens = new Map(meta.tokens.map(token => [token.index, token]));
      meta.universe.forEach((pair, index) => {
        const base = tokens.get(pair.tokens[0] ?? -1), quote = tokens.get(pair.tokens[1] ?? -1), ctx = contexts[index];
        // Only USD-stable quoted spot pairs can be used as a USD price series.
        if (!base || quote?.name !== "USDC" || !ctx) return;
        const row = instrument("spot", pair.name, base.name, `${base.fullName || base.name} · Hyperliquid spot`, ctx);
        if (row) rows.push(row);
      });
    }
    requests.slice(1).forEach(result => {
      if (result.status !== "fulfilled") return;
      const [meta, contexts] = result.value as [PerpMeta, Context[]];
      meta.universe.forEach((asset, index) => {
        const ctx = contexts[index];
        if (asset.isDelisted) {
          rows.push({ id: hyperliquidId("perp", asset.name), coin: asset.name, kind: "perp", symbol: asset.name,
            name: `${asset.name} · Hyperliquid ${asset.name.includes(":") ? "HIP-3" : "perpetual"}`,
            image: "", price: 0, chg: null, volume: null, mcap: null, source: "hyperliquid", delisted: true });
          return;
        }
        if (!ctx) return;
        const row = instrument("perp", asset.name, asset.name, `${asset.name} · Hyperliquid ${asset.name.includes(":") ? "HIP-3" : "perpetual"}`, ctx);
        if (row) rows.push(row);
        if (row) perps.set(asset.name, perpStats(asset.maxLeverage, ctx, row.price));
      });
    });
    if (!rows.length) throw new Error("No Hyperliquid markets available");
    catalog = { at: Date.now(), rows, perps };
    return rows;
  })().catch(error => { if (catalog) return catalog.rows; throw error; }).finally(() => { pending = null; });
  return pending;
}

const finite = (value: string | undefined) => { const n = Number(value); return value != null && value !== "" && Number.isFinite(n) ? n : null; };
function perpStats(maxLeverage: number | undefined, ctx: Context, price: number): PerpStats {
  const oi = finite(ctx.openInterest);
  return {
    maxLeverage: maxLeverage != null && maxLeverage > 0 ? maxLeverage : null,
    funding: finite(ctx.funding),
    premium: finite(ctx.premium),
    openInterestUsd: oi != null ? oi * price : null,
    volumeUsd: finite(ctx.dayNtlVlm),
  };
}

/** Perp details by coin, from the same cached fetch as the market list. */
export async function hyperliquidPerpStats(): Promise<Map<string, PerpStats>> {
  await hyperliquidMarkets();
  return catalog?.perps ?? new Map();
}

export async function hyperliquidDelisted(ids: string[]): Promise<string[]> {
  if (!ids.some(needsHyperliquidStatus)) return [];
  // An outage or an absent instrument is not evidence of delisting.
  return delistedAssetIds(ids, await hyperliquidMarkets().catch(() => []));
}

export type HyperCandle = { t: number; T: number; s: string; c: string; v: string };
export function parseHyperCandles(rows: HyperCandle[], coin: string, now = Date.now()): Series {
  const prices: [number, number][] = [], volumes: [number, number][] = [];
  for (const row of rows) {
    const price = Number(row.c), time = row.T + 1, volume = Number(row.v) * price;
    if (row.s !== coin || time > now || !Number.isFinite(time) || !(price > 0) || !Number.isFinite(price)) continue;
    prices.push([time, price]);
    if (Number.isFinite(volume)) volumes.push([time, volume]);
  }
  prices.sort((a, b) => a[0] - b[0]);
  return { prices, volumes };
}
export function hyperInterval(days: string): { interval: string; ms: number } {
  const d = Number(days);
  if (d <= 1) return { interval: "5m", ms: 300000 };
  if (d <= 30) return { interval: "1h", ms: 3600000 };
  if (d <= 90) return { interval: "4h", ms: 14400000 };
  return { interval: "1d", ms: 86400000 };
}
export async function hyperliquidRange(coin: string, start: number, end: number, interval = "5m"): Promise<Series> {
  const rows = await info<HyperCandle[]>({ type: "candleSnapshot", req: { coin, interval, startTime: start, endTime: end } });
  if (!Array.isArray(rows)) throw new Error("Unexpected Hyperliquid candle response");
  return parseHyperCandles(rows, coin, end);
}
export async function fetchHyperliquidHistory(id: string, symbol: string | undefined, days: string, reference: number | null): Promise<Series | null> {
  const native = id.startsWith("hl:");
  const rows = await hyperliquidMarkets();
  // Only spot may act as a fallback for a CG token: perps/HIP-3 are distinct products.
  const asset = native ? rows.find(row => row.id === id) : rows.find(row => !row.delisted && row.kind === "spot" && row.symbol.toUpperCase() === symbol?.toUpperCase() && priceMatches(row.price, reference));
  if (!asset) return null;
  const { interval, ms } = hyperInterval(days);
  const end = Date.now(), window = Number(days) <= 1 ? 5000 : Math.min(5000, Math.max(1, Number(days)) * 86400000 / ms);
  const series = await hyperliquidRange(asset.coin, end - window * ms, end, interval);
  const last = series.prices.at(-1)?.[1];
  if (!last || (!native && !priceMatches(last, reference))) return null;
  return series;
}