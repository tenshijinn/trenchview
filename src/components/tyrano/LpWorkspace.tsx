import { useState } from "react";
import type { ReactNode } from "react";
import { ArrowLeftRight, ChevronDown, Layers, SlidersHorizontal, FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover } from "@/components/Popover";

function PoolPicker({ label }: { label: string }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("Trending");
  return <div className="relative">
    <Button variant="outline" onClick={() => setOpen(!open)} className="h-[42px] gap-2"><Layers className="h-4 w-4" />{label}<ChevronDown className="h-3 w-3" /></Button>
    <Popover open={open} onClose={() => setOpen(false)}>
      <div className="border-b border-border p-3">
        <input aria-label={`Search ${label}`} value={query} onChange={e => setQuery(e.target.value)} placeholder="Search pool, pair or DEX…" className="w-full rounded-md border border-border bg-panel px-3 py-2 text-sm outline-none focus:border-primary" />
        <div role="group" aria-label="Pool order" className="mt-2 flex gap-1">
          {["Trending", "TVL", "Fee APR"].map(value => <Button key={value} size="sm" variant={sort === value ? "secondary" : "ghost"} aria-pressed={sort === value} onClick={() => setSort(value)} className="h-7 px-2 text-xs">{value}</Button>)}
        </div>
      </div>
      <div className="grid grid-cols-4 gap-1 px-3 pt-3 text-[10px] text-muted-foreground"><span>Pool</span><span>24h volume</span><span>Fee APR</span><span>TVL</span></div>
      <p role="status" className="px-4 py-8 text-center text-sm text-muted-foreground">LP data source not connected yet.</p>
    </Popover>
  </div>;
}

export function LpWorkspace({ controls }: { controls: ReactNode }) {
  return <>
    <section className="panel-frame flex min-h-0 flex-1 flex-col overflow-hidden" aria-label="LP comparison">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><Layers className="h-4 w-4 text-primary" />LP A / LP B</h2>
        <span className="text-xs text-muted-foreground">LP position value · indexed to 100</span>
      </div>
      <div className="grid grid-cols-2 gap-x-5 gap-y-2 border-b border-border px-4 py-3 text-xs sm:grid-cols-4">
        {["Volume / TVL", "Fee APR", "Pair volatility", "Price range"].map(label => <div key={label} className="flex items-center justify-between gap-2"><span className="text-muted-foreground">{label}</span><span className="font-mono">—</span></div>)}
      </div>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
        <Layers className="h-9 w-9 text-primary" />
        <h3 className="text-base font-semibold">LP vs LP</h3>
        <p className="max-w-80 text-sm text-muted-foreground">Awaiting the LP data source.</p>
      </div>
    </section>
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      {controls}
      <PoolPicker label="LP A" />
      <Button variant="outline" size="icon" disabled aria-label="Switch LPs" className="h-[42px] w-8"><ArrowLeftRight className="h-4 w-4" /></Button>
      <PoolPicker label="LP B" />
      <div className="hidden flex-1 sm:block" />
      <Button variant="outline" disabled title="Requires LP position history"><FlaskConical className="h-4 w-4" />Backtest</Button>
      <Button variant="outline" disabled title="Requires LP position history"><SlidersHorizontal className="h-4 w-4" />Indicators</Button>
    </div>
  </>;
}