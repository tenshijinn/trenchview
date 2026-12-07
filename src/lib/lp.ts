/** Client-safe liquidity pool (LP) types and maths for Tyrano mode. */
export type LpPool = {
  /** `<network>:<pool address>`, the exact on-chain pool. */
  id: string;
  network: string;
  address: string;
  /** Pair label without the fee tier, e.g. "SOL / USDC". */
  name: string;
  dex: string;
  image: string;
  tvl: number | null;
  volume24h: number | null;
  /** Swap fee in percent (0.05 = 0.05%); null when the provider does not publish it. */
  feePct: number | null;
  chg24h: number | null;
  /** Free plan: pools outside the free allowance are shown blurred and not selectable. */
  locked?: boolean;
};

export type LpStats = {
  /** Standard deviation of daily log returns of the pool's own price, in percent. */
  volatility: number;
  low: number;
  high: number;
  /** Where the latest price sits inside the low–high range, 0–100. */
  position: number;
  days: number;
};

export const FREE_LP_LIMIT = 3;

const NETWORK_RE = /^[a-z0-9_-]{1,40}$/;
const ADDRESS_RE = /^[A-Za-z0-9_:.-]{1,200}$/;

export function parseLpId(id: string): { network: string; address: string } | null {
  const at = id.indexOf(":");
  if (at < 1) return null;
  const network = id.slice(0, at);
  const address = id.slice(at + 1);
  return NETWORK_RE.test(network) && ADDRESS_RE.test(address) ? { network, address } : null;
}

/** Fee tier from the provider field, else from a pool name such as "WETH / USDC 0.05%". */
export function feePercent(explicit: unknown, name: string): number | null {
  const direct = typeof explicit === "string" || typeof explicit === "number" ? Number(explicit) : NaN;
  if (Number.isFinite(direct) && direct > 0) return direct;
  const m = /(\d+(?:\.\d+)?)%\s*$/.exec(name);
  const parsed = m ? Number(m[1]) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/** 24h volume divided by TVL; null without both figures. */
export function turnover(p: Pick<LpPool, "tvl" | "volume24h">): number | null {
  return p.tvl && p.tvl > 0 && typeof p.volume24h === "number" ? p.volume24h / p.tvl : null;
}

/** Fee APR in percent = 24h volume x fee rate x 365 / TVL. Null when the fee tier is unknown. */
export function feeApr(p: Pick<LpPool, "tvl" | "volume24h" | "feePct">): number | null {
  const t = turnover(p);
  return t == null || p.feePct == null ? null : t * (p.feePct / 100) * 365 * 100;
}

/** Volatility and range from the pool's own daily closes (oldest first). */
export function lpStats(closes: number[]): LpStats | null {
  const c = closes.filter((v) => Number.isFinite(v) && v > 0);
  if (c.length < 5) return null;
  const rets: number[] = [];
  for (let i = 1; i < c.length; i++) rets.push(Math.log(c[i]! / c[i - 1]!));
  const mean = rets.reduce((s, v) => s + v, 0) / rets.length;
  const variance = rets.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(1, rets.length - 1);
  const low = Math.min(...c);
  const high = Math.max(...c);
  const last = c[c.length - 1]!;
  return {
    volatility: Math.sqrt(variance) * 100,
    low,
    high,
    position: high > low ? ((last - low) / (high - low)) * 100 : 50,
    days: c.length,
  };
}

/** Finer pool candles requested per chart timeframe, so ratio wicks come from real closes. */
export const LP_FEEDS: Record<string, { unit: "minute" | "hour" | "day"; aggregate: number }> = {
  "5m": { unit: "minute", aggregate: 1 },
  "15m": { unit: "minute", aggregate: 5 },
  "1h": { unit: "minute", aggregate: 15 },
  "4h": { unit: "hour", aggregate: 1 },
  "12h": { unit: "hour", aggregate: 4 },
  "1d": { unit: "hour", aggregate: 4 },
  "1w": { unit: "day", aggregate: 1 },
  "1M": { unit: "day", aggregate: 1 },
};

/** Provider rows are [unix seconds, open, high, low, close, volume]. */
export function lpSeries(rows: number[][]): { prices: [number, number][]; volumes: [number, number][] } {
  const prices: [number, number][] = [];
  const volumes: [number, number][] = [];
  for (const r of rows) {
    const t = r[0];
    const close = r[4];
    if (typeof t !== "number" || typeof close !== "number" || !(close > 0)) continue;
    prices.push([t * 1000, close]);
    volumes.push([t * 1000, typeof r[5] === "number" ? r[5] : 0]);
  }
  return { prices, volumes };
}

const LP_FEED_STEPS: { unit: "minute" | "hour" | "day"; aggregate: number; sec: number }[] = [
  { unit: "minute", aggregate: 1, sec: 60 }, { unit: "minute", aggregate: 5, sec: 300 }, { unit: "minute", aggregate: 15, sec: 900 },
  { unit: "hour", aggregate: 1, sec: 3600 }, { unit: "hour", aggregate: 4, sec: 14400 }, { unit: "day", aggregate: 1, sec: 86400 },
];
/** Pool candles for a history range: the finest step whose 1,000 bars cover it; the timeframe default without a range. */
export function lpFeedFor(tf: string, bucketSec: number, rangeDays: number | "max" | null): { unit: "minute" | "hour" | "day"; aggregate: number } | undefined {
  const base = LP_FEEDS[tf];
  if (!base || rangeDays === null) return base;
  const fits = LP_FEED_STEPS.filter((s) => s.sec <= bucketSec);
  const baseSec = LP_FEED_STEPS.find((s) => s.unit === base.unit && s.aggregate === base.aggregate)?.sec ?? 0;
  const pick = fits.find((s) => s.sec >= baseSec && rangeDays !== "max" && s.sec * 1000 >= rangeDays * 86400) ?? fits[fits.length - 1];
  return pick ? { unit: pick.unit, aggregate: pick.aggregate } : base;
}
