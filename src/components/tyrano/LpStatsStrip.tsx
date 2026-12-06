import { turnover, type LpPool, type LpStats } from "@/lib/lp";
import { aprText, usdCompact } from "./LpPicker";

const price = (v: number) => Intl.NumberFormat("en", { maximumSignificantDigits: 4 }).format(v);

function Row({ tag, pool, stats }: { tag: string; pool: LpPool; stats: LpStats | null }) {
  const t = turnover(pool);
  const items: [string, string, string][] = [
    ["Vol / TVL", t == null ? "—" : `${t.toFixed(2)}×`, `24h volume ${usdCompact(pool.volume24h)} ÷ TVL ${usdCompact(pool.tvl)}`],
    ["Fee APR", aprText(pool), pool.feePct == null ? "This DEX does not publish the pool's fee rate, so fee APR is not shown." : `24h volume × ${pool.feePct}% fee × 365 ÷ TVL. Changes daily with volume.`],
    ["Volatility", stats ? `${stats.volatility.toFixed(1)}%/d` : "—", stats ? `Typical daily move of the pool's own price over ${stats.days} days.` : "Not enough daily history."],
    ["Range", stats ? `${stats.position.toFixed(0)}%` : "—", stats ? `Latest price sits ${stats.position.toFixed(0)}% of the way between the ${stats.days}-day low ${price(stats.low)} and high ${price(stats.high)}.` : "Not enough daily history."],
  ];
  return <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5">
    <span className="min-w-0 truncate font-semibold text-foreground"><span className="text-primary">{tag}</span> {pool.name} <span className="font-normal text-muted-foreground">· {pool.dex}</span></span>
    {items.map(([k, v, hint]) => <span key={k} title={hint} className="whitespace-nowrap text-muted-foreground">{k} <span className="font-mono text-foreground">{v}</span></span>)}
  </div>;
}

/** Factual pool figures only; the chart below is pool price, not an LP position's return. */
export function LpStatsStrip({ a, b, stats }: { a: LpPool | null; b: LpPool | null; stats: { a: LpStats | null; b: LpStats | null } }) {
  if (!a && !b) return null;
  return <div aria-label="Pool figures" className="flex flex-col gap-1 border-b border-border px-5 py-1.5 text-[11px] max-sm:px-3">
    {a ? <Row tag="A" pool={a} stats={stats.a} /> : null}
    {b ? <Row tag="B" pool={b} stats={stats.b} /> : null}
  </div>;
}
