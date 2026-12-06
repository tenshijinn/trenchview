import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover } from "@/components/Popover";
import { feeApr, type LpPool } from "@/lib/lp";
import { searchLpPools } from "@/lib/lp.functions";

const SORTS = ["Trending", "Volume", "TVL", "Fee APR"] as const;
type Sort = (typeof SORTS)[number];

export const usdCompact = (v: number | null | undefined) =>
  typeof v === "number" ? `$${Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(v)}` : "—";
export const aprText = (p: LpPool) => {
  const apr = feeApr(p);
  return apr == null ? "—" : `${apr >= 100 ? apr.toFixed(0) : apr.toFixed(1)}%`;
};

function PoolIcon({ pool, size }: { pool: LpPool | null; size: string }) {
  return pool?.image
    ? <img src={pool.image} alt="" className={`${size} shrink-0 rounded-full bg-panel`} />
    : <Layers className={`${size} shrink-0 text-muted-foreground`} />;
}

export function LpPicker({ label, pool, otherId, pools, loading, error, member, onSelect }: {
  label: string;
  pool: LpPool | null;
  otherId: string | null;
  pools: LpPool[];
  loading: boolean;
  error: string | null;
  member: boolean;
  onSelect: (pool: LpPool) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("Trending");
  const [remote, setRemote] = useState<LpPool[]>([]);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) searchRef.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    const f = q.trim();
    if (f.length < 2 || !member) return setRemote([]);
    let cancelled = false;
    const t = setTimeout(() => {
      searchLpPools({ data: { q: f } }).then((r) => { if (!cancelled) setRemote(r); }).catch(() => {});
    }, 350);
    return () => { cancelled = true; clearTimeout(t); };
  }, [q, member]);

  const rank = useMemo(() => new Map(pools.map((p, i) => [p.id, i + 1])), [pools]);
  const rows = useMemo(() => {
    const f = q.trim().toLowerCase();
    const local = f ? pools.filter((p) => `${p.name} ${p.dex} ${p.network}`.toLowerCase().includes(f)) : pools;
    const seen = new Set(local.map((p) => p.id));
    const all = [...local, ...remote.filter((p) => !seen.has(p.id))];
    const by = (pick: (p: LpPool) => number | null) =>
      [...all].sort((x, y) => (pick(y) ?? -1) - (pick(x) ?? -1));
    if (sort === "Volume") return by((p) => p.volume24h);
    if (sort === "TVL") return by((p) => p.tvl);
    if (sort === "Fee APR") return by(feeApr);
    return all;
  }, [pools, remote, q, sort]);

  const cols = "grid grid-cols-[22px_minmax(0,1fr)_56px_52px] items-center gap-2 sm:grid-cols-[26px_minmax(0,1fr)_72px_64px_72px]";
  return <div className="relative">
    <Button variant="outline" onClick={() => setOpen((o) => !o)} aria-label={pool ? `${label}: ${pool.name}` : `Select ${label}`}
      className="flex min-w-0 items-center justify-between gap-2 rounded-xl border-2 border-border bg-card px-3 py-2.5 text-sm font-semibold transition-colors hover:border-primary max-sm:h-12 max-sm:w-full sm:min-w-[148px] sm:px-4">
      <span className="flex min-w-0 items-center gap-1.5">
        <PoolIcon pool={pool} size="h-[18px] w-[18px]" />
        <span className="max-w-32 truncate max-sm:max-w-[60vw]">{pool ? pool.name.replace(/\s+/g, "") : label}</span>
      </span>
      <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
    </Button>
    <Popover open={open} onClose={() => setOpen(false)} className="max-sm:fixed max-sm:inset-x-2 max-sm:bottom-2 max-sm:w-auto max-sm:max-w-none sm:w-[520px]">
      <div className="border-b border-border p-2.5">
        <div className="mb-2 flex items-baseline justify-between gap-2 text-xs text-muted-foreground">
          <b className="text-[13px] font-semibold text-foreground">Select {label}</b>
          <span className="truncate">live DEX pools · all networks</span>
        </div>
        <input ref={searchRef} aria-label={`Search ${label}`} value={q} onChange={(e) => setQ(e.target.value)}
          placeholder={member ? "Search pair, token or pool address…" : "Filter trending pools…"}
          className="w-full rounded-lg border border-border bg-panel px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus:border-primary" />
        <div role="group" aria-label="Pool order" className="mt-2 flex flex-wrap gap-1.5">
          {SORTS.map((value) => <Button key={value} size="sm" variant="outline" aria-pressed={sort === value} onClick={() => setSort(value)}
            className={`h-6 rounded-full px-2.5 text-[11px] ${sort === value ? "border-primary bg-primary/10 text-foreground" : "text-muted-foreground"}`}>{value}</Button>)}
        </div>
      </div>
      {!member ? <a href="/pricing" className="flex items-center justify-between gap-2 border-b border-border bg-panel px-3 py-2 text-xs font-semibold hover:bg-card">
        <span className="text-muted-foreground">Free plan: top 3 trending pools</span>
        <span className="rounded-lg bg-primary px-2.5 py-1 text-primary-foreground">Unlock all pools — $15/mo</span>
      </a> : null}
      <div className={`${cols} px-4 pb-1 pt-2 font-mono text-[10px] uppercase tracking-wide text-muted-foreground`}>
        <span /><span>Pool</span><span className="text-right">Vol 24h</span><span className="text-right max-sm:hidden">Fee APR</span><span className="text-right">TVL</span>
      </div>
      <div className="overflow-y-auto px-1.5 pb-2">
        {rows.length === 0 ? <p role="status" className="p-6 text-center text-xs text-muted-foreground">
          {loading ? "Loading pools…" : error ?? "No pools match."}
        </p> : null}
        {rows.map((p) => {
          const r = rank.get(p.id);
          const taken = p.id === otherId;
          const locked = p.locked === true;
          return <Button key={p.id} variant="ghost" disabled={taken || locked} title={taken ? "Already selected on the other side" : undefined}
            onClick={() => { onSelect(p); setOpen(false); setQ(""); }}
            className={`${cols} h-auto w-full rounded-lg px-2.5 py-2 text-left font-normal hover:bg-panel ${p.id === pool?.id ? "border border-primary bg-primary/10" : ""} ${locked ? "select-none blur-[3px]" : ""}`}>
            <PoolIcon pool={p} size="h-[22px] w-[22px]" />
            <span className="min-w-0">
              <span className="flex min-w-0 items-center gap-1.5 text-[13px] font-semibold">
                <span className="truncate">{p.name}</span>
                {r && r <= 3 ? <span className="shrink-0 rounded bg-primary/15 px-1 font-mono text-[9.5px] font-bold text-primary">HOT #{r}</span> : null}
              </span>
              <span className="block truncate font-mono text-[10.5px] text-muted-foreground">{p.dex} · {p.network}{p.feePct != null ? ` · ${p.feePct}% fee` : ""}</span>
            </span>
            <span className="text-right font-mono text-[11.5px]">{usdCompact(p.volume24h)}</span>
            <span className="text-right font-mono text-[11.5px] max-sm:hidden">{aprText(p)}</span>
            <span className="text-right font-mono text-[11.5px]">{usdCompact(p.tvl)}</span>
          </Button>;
        })}
      </div>
    </Popover>
  </div>;
}
