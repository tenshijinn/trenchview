import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Popover } from "./Popover";
import { isBridgedOrStable, type Token } from "@/lib/market";
import { searchTokens } from "@/lib/market.functions";
import { MarketSourceIcon } from "./MarketSourceIcon";
import { Button } from "./ui/button";

export function TokenPicker({
  label,
  token,
  universe,
  gainers,
  hideBridged,
  member,
  priceSource,
  onHideBridgedChange,
  onSelect,
}: {
  label: string;
  token: Token | null;
  universe: Token[];
  gainers: Token[];
  hideBridged: boolean;
  member?: boolean;
  priceSource?: Token["source"] | null;
  onHideBridgedChange: (v: boolean) => void;
  onSelect: (t: Token) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [remote, setRemote] = useState<Token[]>([]);
  const searchRef = useRef<HTMLInputElement>(null);

  // Focus the search box without letting the browser scroll the page to it.
  useEffect(() => {
    if (open) searchRef.current?.focus({ preventScroll: true });
  }, [open]);

  const filter = (list: Token[]) => {
    let out = hideBridged ? list.filter((c) => !isBridgedOrStable(c)) : list;
    const f = q.trim().toLowerCase();
    if (f) {
      out = out.filter(
        (c) => c.symbol.toLowerCase().includes(f) || c.name.toLowerCase().includes(f),
      );
    }
    return out;
  };

  // Top 24h gainers lead the list, ranked by percentage gained.
  const top = useMemo(() => filter(gainers).slice(0, 50), [gainers, hideBridged, q]);
  const base = useMemo(() => {
    const shown = new Set(top.map((t) => t.id));
    return filter(universe.filter((c) => !shown.has(c.id))).slice(0, 150);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [universe, top, hideBridged, q]);

  useEffect(() => {
    const f = q.trim();
    if (f.length < 2 || !member) {
      setRemote([]);
      return;
    }
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const r = await searchTokens({ data: { q: f } });
        if (!cancelled)
          setRemote(
            r.filter(
              (c: Token) => !base.some((b) => b.id === c.id) && !top.some((b) => b.id === c.id),
            ),
          );
      } catch {
        /* ignore */
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [q, base, top, member]);


  return (
    <div className="relative">
      <Button variant="outline"
        onClick={() => setOpen((o) => !o)}
        className="flex min-w-0 items-center justify-between gap-2 rounded-xl border-2 border-border bg-card px-3 py-2.5 max-sm:h-12 max-sm:w-full text-sm font-semibold transition-colors hover:border-primary sm:min-w-[148px] sm:px-4"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {token?.image ? (
            <img src={token.image} alt="" className="h-[18px] w-[18px] rounded-full" />
          ) : null}
          <span className="max-w-24 truncate max-sm:max-w-[60vw]">{token ? token.symbol : label}</span>
          <MarketSourceIcon source={priceSource ?? token?.source ?? null} listing={!priceSource} />
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
      </Button>

      <Popover open={open} onClose={() => setOpen(false)} className="max-sm:fixed max-sm:inset-x-2 max-sm:bottom-2 max-sm:w-auto max-sm:max-w-none sm:w-[520px]">
        <div className="border-b border-border p-2.5">
          <div className="mb-2 flex items-baseline justify-between gap-2 text-xs text-muted-foreground max-sm:hidden">
            <b className="text-[13px] font-semibold text-foreground">Select {label}</b>
            <span>top 24h gainers first</span>
          </div>
          <input
            ref={searchRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search token or ticker…"
            className="w-full rounded-lg border border-border bg-panel px-3 py-2 text-sm outline-none placeholder:text-muted-foreground"
          />
          <label className="mt-2 flex cursor-pointer select-none items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={hideBridged}
              onChange={(e) => onHideBridgedChange(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--primary)]"
            />
            Hide stablecoins &amp; bridged/wrapped
          </label>
        </div>

        {member === false ? (
          <a
            href="/pricing"
            className="flex items-center justify-between gap-2 border-b border-border bg-panel px-3 py-2.5 text-xs font-semibold hover:bg-card"
          >
            <span className="text-muted-foreground">
              Free plan: top 3 gainers only
            </span>
            <span className="rounded-lg bg-primary px-2.5 py-1 text-primary-foreground">
              Unlock all tokens — $15/mo
            </span>
          </a>
        ) : null}

        <div className={`${ROW_GRID} px-4 pb-1 pt-2 font-mono text-[10px] uppercase tracking-wide text-muted-foreground max-sm:hidden`}>
          <span /><span>Token</span><span className="text-right">Price</span><span className="text-right">24h</span><span className="text-right">Mcap</span>
        </div>
        <div className="overflow-y-auto p-1.5 sm:pt-0.5">
          {top.length === 0 && base.length === 0 && remote.length === 0 ? (
            <div className="p-5 text-center text-xs text-muted-foreground">
              {universe.length ? "No matches" : "Loading tokens…"}
            </div>
          ) : null}

          {top.length ? (
            <div className="px-2.5 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Top 24h gainers
            </div>
          ) : null}
          {top.map((c, i) => (
            <Row
              key={c.id}
              c={c}
              rank={i + 1}
              onClick={() => {
                onSelect(c);
                setOpen(false);
                setQ("");
              }}
            />
          ))}

          {base.length ? (
            <div className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              All tokens
            </div>
          ) : null}
          {base.map((c) => (
            <Row
              key={c.id}
              c={c}
              onClick={() => {
                onSelect(c);
                setOpen(false);
                setQ("");
              }}
            />
          ))}


          {remote.length ? (
            <div className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Search results
            </div>
          ) : null}
          {remote.map((c) => (
            <Row
              key={c.id}
              c={c}
              onClick={() => {
                onSelect(c);
                setOpen(false);
                setQ("");
              }}
            />
          ))}
        </div>
      </Popover>
    </div>
  );
}

/** Desktop rows are a five-column table; phones keep the compact single line. */
const ROW_GRID = "sm:grid sm:grid-cols-[26px_minmax(0,1fr)_84px_60px_72px] sm:items-center sm:gap-2";
const compactUsd = (v: number) => `$${Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(v)}`;

function Row({ c, rank, onClick }: { c: Token; rank?: number; onClick: () => void }) {
  const locked = c.locked === true;
  const mcap = typeof c.mcap === "number" ? compactUsd(c.mcap) : "—";
  return (
    <Button variant="ghost"
      onClick={locked ? undefined : onClick}
      disabled={locked}
      aria-disabled={locked}
      className={`flex h-auto w-full items-center justify-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-normal transition-colors ${ROW_GRID} ${
        locked ? "pointer-events-none select-none blur-[3px] opacity-70" : "hover:bg-panel"
      }`}
    >
      {rank ? (
        <span className="w-4 shrink-0 text-right font-mono text-[11px] text-muted-foreground sm:hidden">
          {rank}
        </span>
      ) : null}
      {c.image ? <img src={c.image} alt="" className="h-[22px] w-[22px] shrink-0 rounded-full bg-panel" /> : <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-panel"><MarketSourceIcon source={c.source ?? null} listing /></span>}

      <span className="min-w-0 flex-1 text-left">
        <span className="flex min-w-0 items-center gap-1.5 font-bold leading-tight">
          <span className="truncate">{c.symbol}</span><MarketSourceIcon source={c.source ?? null} listing />
          {rank ? <span className={`shrink-0 rounded px-1 font-mono text-[9.5px] font-bold max-sm:hidden ${rank <= 3 ? "bg-primary/15 text-primary" : "text-muted-foreground"}`}>{rank <= 3 ? `TOP #${rank}` : `#${rank}`}</span> : null}
        </span>
        <span className="block truncate text-xs text-muted-foreground">{c.name}</span>
        <span className="block truncate font-mono text-[10px] text-muted-foreground sm:hidden">Mcap {mcap}</span>
      </span>
      <span className="shrink-0 text-right font-mono text-[11px] text-muted-foreground sm:text-[11.5px] sm:text-foreground" title="USD price">{typeof c.price === "number" ? `$${Intl.NumberFormat("en", { maximumSignificantDigits: 4 }).format(c.price)}` : "—"}</span>
      <span
        className={`ml-auto shrink-0 text-right font-mono text-xs font-semibold sm:ml-0 sm:text-[11.5px] ${typeof c.chg !== "number" ? "text-muted-foreground max-sm:hidden" : c.chg >= 0 ? "text-up" : "text-down"}`}
      >
        {typeof c.chg === "number" ? `${c.chg >= 0 ? "+" : ""}${c.chg.toFixed(1)}%` : "—"}
      </span>
      <span className="text-right font-mono text-[11.5px] max-sm:hidden" title="Market cap">{mcap}</span>
    </Button>
  );
}
