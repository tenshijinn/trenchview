import { useState } from "react";
import { Star, X, ChevronRight } from "lucide-react";
import type { WatchItem } from "@/lib/watchlist.functions";
import { WATCHLIST_LIMIT } from "@/lib/watchlist.functions";

export function WatchlistDock({
  open,
  onToggle,
  member,
  signedIn,
  items,
  onPick,
  onRemove,
}: {
  open: boolean;
  onToggle: () => void;
  member: boolean;
  signedIn: boolean;
  items: WatchItem[];
  onPick: (w: WatchItem) => void;
  onRemove: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const shown = items.filter((w) =>
    `${w.symbol_a}/${w.symbol_b}`.toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <div className="flex shrink-0 border-l border-border bg-panel">
      {open ? (
        <div className="flex w-[180px] shrink-0 flex-col sm:w-[260px]">
          <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <Star className="h-4 w-4 fill-primary text-primary" /> Watchlist
              {member ? (
                <span className="text-xs font-normal text-muted-foreground">
                  ({items.length}/{WATCHLIST_LIMIT})
                </span>
              ) : null}
            </span>
            <button onClick={onToggle} aria-label="Close watchlist" className="text-muted-foreground hover:text-foreground">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          {!member ? (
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
              <div className="min-h-0 flex-1 overflow-y-auto">
                {shown.length === 0 ? (
                  <p className="px-3 py-4 text-xs text-muted-foreground">
                    {items.length ? "No matches." : "Tap the star next to a pair to save it here."}
                  </p>
                ) : (
                  shown.map((w) => (
                    <div key={w.id} className="group flex items-center gap-2 px-3 py-2 hover:bg-card">
                      <button onClick={() => onPick(w)} className="flex flex-1 items-center justify-between text-left text-sm">
                        <span className="font-semibold">
                          {w.symbol_a}<span className="text-muted-foreground"> / </span>{w.symbol_b}
                        </span>
                        {w.chg != null ? (
                          <span className={`text-xs font-semibold ${w.chg >= 0 ? "text-up" : "text-down"}`}>
                            {w.chg >= 0 ? "+" : ""}{w.chg.toFixed(2)}%
                          </span>
                        ) : null}
                      </button>
                      <button onClick={() => onRemove(w.id)} aria-label="Remove pair" className="text-muted-foreground opacity-0 hover:text-foreground group-hover:opacity-100">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      ) : (
        <button onClick={onToggle} title="Watchlist" aria-label="Open watchlist" className="flex w-10 shrink-0 flex-col items-center gap-2 py-3 text-muted-foreground hover:text-foreground">
          <Star className="h-[18px] w-[18px]" />
          <span className="text-[10px] font-semibold [writing-mode:vertical-rl]">Watchlist</span>
        </button>
      )}
    </div>
  );
}
