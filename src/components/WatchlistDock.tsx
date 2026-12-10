import { useState, type ReactNode } from "react";
import { Star, X, Users, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { WatchItem } from "@/lib/watchlist.functions";
import { WATCHLIST_LIMIT } from "@/lib/watchlist.functions";

const tabClass = (active: boolean) =>
  cn(
    "h-7 shrink-0 gap-1.5 rounded-lg px-2 text-xs font-semibold transition-all",
    active
      ? "ml-1.5 border-l-2 border-primary bg-primary/10 pl-2.5 text-primary"
      : "text-muted-foreground hover:bg-card hover:text-foreground",
  );

export type DockTab = "watchlist" | "community" | "tracking";

export function WatchlistDock({
  open,
  onToggle,
  member,
  signedIn,
  items,
  onPick,
  onRemove,
  tab,
  onTabChange,
  community,
  tracking,
  actions,
}: {
  open: boolean;
  onToggle: () => void;
  member: boolean;
  signedIn: boolean;
  items: WatchItem[];
  onPick: (w: WatchItem) => void;
  onRemove: (id: string) => void;
  tab: DockTab;
  onTabChange: (tab: DockTab) => void;
  community: ReactNode;
  /** Tracked wallets tab; shown only when provided (Tyranno Trenches, Tokens). */
  tracking?: ReactNode;
  actions?: ReactNode;
}) {
  const [q, setQ] = useState("");
  const shown = items.filter((w) =>
    `${w.symbol_a}/${w.symbol_b}`.toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <div data-snapshot-exclude="true" className={`relative flex shrink-0 border-l border-border bg-panel max-sm:w-full max-sm:border-l-0 max-sm:border-t ${open ? "w-[300px] sm:w-[340px] max-sm:h-[55%]" : "w-10 max-sm:hidden"}`}>
      {open ? (
        <div className="absolute inset-0 flex min-h-0 shrink-0 flex-col">
          <div className="flex items-center justify-between gap-1 border-b border-border p-2">
            <div className="flex min-w-0 gap-1" role="tablist" aria-label="Chart side panel">
              <Button role="tab" aria-selected={tab === "watchlist"} variant="ghost" size="sm" className={tabClass(tab === "watchlist")} onClick={() => onTabChange("watchlist")}><Star /> Watchlist</Button>
              <Button role="tab" aria-selected={tab === "community"} variant="ghost" size="sm" className={tabClass(tab === "community")} onClick={() => onTabChange("community")}><Users /> Community</Button>
              {tracking ? <Button role="tab" aria-selected={tab === "tracking"} variant="ghost" size="sm" className={tabClass(tab === "tracking")} onClick={() => onTabChange("tracking")}><Wallet /> Tracking</Button> : null}
            </div>
            <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground" onClick={onToggle} aria-label="Close side panel"><X className="h-4 w-4" /></Button>
          </div>
          {tab === "tracking" && tracking ? tracking : tab === "community" ? community : !member ? (
            <div className="m-3 rounded-xl border border-border bg-card p-4 text-sm">
              <p className="font-semibold">Save your favourite rotation pairs</p>
              <p className="mt-1 text-muted-foreground">
                The watchlist is for TrenchView members ($15/mo).
              </p>
              <a href="/pricing" className="mt-3 inline-block rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">
                {signedIn ? "Become a member" : "See membership"}
              </a>
            </div>
          ) : (
            <>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Filter pairs…"
                className="m-2 rounded-lg border border-border bg-card px-2.5 py-1.5 text-sm outline-none focus:border-primary"
              />
              <p className="px-3 pb-1 text-[10px] text-muted-foreground">{items.length}/{WATCHLIST_LIMIT} saved pairs</p>
              <div className="min-h-0 flex-1 overflow-y-auto">
                {shown.length === 0 ? (
                  <p className="px-3 py-4 text-xs text-muted-foreground">
                    {items.length ? "No matches." : "Tap the star next to a pair to save it here."}
                  </p>
                ) : (
                  shown.map((w) => (
                    <div key={w.id} className="group flex items-center gap-2 px-3 py-2 hover:bg-card">
                      <Button variant="ghost" onClick={() => onPick(w)} className="h-auto min-w-0 flex-1 justify-between whitespace-normal p-0 text-left text-sm hover:bg-transparent hover:text-foreground">
                        <span className="flex min-w-0 flex-wrap items-center gap-x-1 gap-y-0.5 font-semibold">
                          <span className={w.delisted_a ? "text-muted-foreground" : ""}>{w.symbol_a}</span>
                          {w.delisted_a ? <span className="text-[9px] font-semibold uppercase text-down" title={`${w.symbol_a} is delisted on Hyperliquid`}>Delisted</span> : null}
                          <span className="text-muted-foreground"> / </span>
                          <span className={w.delisted_b ? "text-muted-foreground" : ""}>{w.symbol_b}</span>
                          {w.delisted_b ? <span className="text-[9px] font-semibold uppercase text-down" title={`${w.symbol_b} is delisted on Hyperliquid`}>Delisted</span> : null}
                        </span>
                        {w.chg != null ? (
                          <span className={`text-xs font-semibold ${w.chg >= 0 ? "text-up" : "text-down"}`}>
                            {w.chg >= 0 ? "+" : ""}{w.chg.toFixed(2)}%
                          </span>
                        ) : null}
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => onRemove(w.id)} aria-label="Remove pair" className="h-6 w-6 shrink-0 text-muted-foreground hover:text-foreground sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100">
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="flex w-10 flex-col gap-2 py-2 max-sm:w-full max-sm:flex-row max-sm:items-center max-sm:justify-end max-sm:py-0">
          {actions}
          <Button onClick={() => { onTabChange("watchlist"); onToggle(); }} title="Watchlist" aria-label="Open watchlist" variant="ghost" size="icon" className={tab === "watchlist" ? "text-primary" : "text-muted-foreground"}><Star /></Button>
          <Button onClick={() => { onTabChange("community"); onToggle(); }} title="Community" aria-label="Open community" variant="ghost" size="icon" className={tab === "community" ? "text-primary" : "text-muted-foreground"}><Users /></Button>
          {tracking ? <Button onClick={() => { onTabChange("tracking"); onToggle(); }} title="Tracking" aria-label="Open tracked wallets" variant="ghost" size="icon" className={tab === "tracking" ? "text-primary" : "text-muted-foreground"}><Wallet /></Button> : null}
        </div>
      )}
    </div>
  );
}
