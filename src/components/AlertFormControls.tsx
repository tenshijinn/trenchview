import { useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Token } from "@/lib/market";
import { SIGNAL_KEYS, SIGNAL_RULES } from "@/lib/backtest";
import { MAX_ALERT_SIGNALS, SIGNAL_LABELS } from "@/lib/alert-signal";

export const alertChoiceClass = "min-h-10 rounded-[10px] border border-border bg-panel px-3.5 py-2 text-sm transition-colors hover:border-primary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 aria-pressed:border-primary aria-pressed:bg-primary/15 aria-pressed:text-foreground";
export const alertCompactChoiceClass = "min-h-8 rounded-[10px] border border-border bg-panel px-2.5 py-1 text-xs transition-colors hover:border-primary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 aria-pressed:border-primary aria-pressed:bg-primary/15 aria-pressed:text-foreground";

export function AlertAssetCard({ label, tokens, value, onChange, compact = false }: {
  label: string; tokens: Token[]; value: string; onChange: (id: string) => void; compact?: boolean;
}) {
  const [query, setQuery] = useState("");
  const selected = tokens.find(t => t.id === value);
  const candidates = !query.trim() && selected ? [selected, ...tokens.filter(t => t.id !== value)] : tokens;
  const matches = candidates.filter(t => `${t.symbol} ${t.name} ${t.id}`.toLowerCase().includes(query.trim().toLowerCase())).slice(0, compact ? 2 : 6);
  return (
    <div className={compact ? "min-w-0 self-stretch rounded-xl border border-border bg-card p-2" : "min-w-0 self-stretch rounded-[14px] border border-border bg-card p-4"}>
      <span className={compact ? "text-xs text-muted-foreground" : "text-sm text-muted-foreground"}>{label}</span>
      <div className={compact ? "mb-2 mt-0.5 truncate text-lg font-semibold" : "mb-3 mt-0.5 truncate text-2xl font-semibold"} aria-live="polite">{selected ? `$${selected.symbol.toUpperCase()}` : "Choose a token"}</div>
      <div className="relative">
        <Search aria-hidden="true" className={compact ? "absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" : "absolute left-3 top-3.5 size-4 text-muted-foreground"} />
        <input aria-label={`Search ${label}`} value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && query.trim() && matches[0]) { e.preventDefault(); onChange(matches[0].id); setQuery(""); } }} placeholder="Search ticker, name or ID" autoComplete="off"
          className={compact ? "h-9 w-full rounded-[10px] border border-border bg-background pl-8 pr-2 text-sm focus-visible:outline-2 focus-visible:outline-primary" : "h-11 w-full rounded-[10px] border border-border bg-background pl-9 pr-3 text-base focus-visible:outline-2 focus-visible:outline-primary"} />
      </div>
      <p className={compact ? "mb-1.5 mt-2 truncate text-[11px] text-muted-foreground" : "mb-2 mt-3 truncate text-xs text-muted-foreground"} title={selected?.id}>{selected ? `${selected.name} · ${selected.id}` : "Pick from your available assets"}</p>
      <div role="group" aria-label={`${label} choices`} className={compact ? "flex flex-wrap gap-1.5" : "flex flex-wrap gap-2"}>
        {matches.map(t => <button key={t.id} type="button" aria-pressed={value === t.id} title={`${t.name} · ${t.id}`} className={compact ? alertCompactChoiceClass : alertChoiceClass}
          onClick={() => { onChange(t.id); setQuery(""); }}>{t.symbol.toUpperCase()}</button>)}
        {!matches.length && <span className="py-2 text-sm text-muted-foreground">No matching assets.</span>}
      </div>
    </div>
  );
}

const GROUPS = [
  { label: "Trend", keys: ["ema", "sma", "supertrend", "usd-anchor"] },
  { label: "Volatility & volume", keys: ["bb", "vwap"] },
  { label: "Momentum", keys: ["rsi", "macd", "adx"] },
];

export function AlertIndicatorPicker({ value, onChange, compact = false }: { value: string[]; onChange: (keys: string[]) => void; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const toggle = (key: string) => onChange(value.includes(key) ? value.filter(k => k !== key) : [...value, key]);
  return (
    <div>
      <div className={compact ? "mb-2 flex items-baseline justify-between gap-3" : "mb-3 flex items-baseline justify-between gap-3"}>
        <h3 className={compact ? "text-[15px] font-medium" : "text-[17px] font-medium"}>{compact ? <><span className="lg:hidden">Indicators</span><span className="max-lg:hidden">What should trigger it?</span></> : "What should trigger it?"}</h3>
        <span className={compact ? "shrink-0 text-xs text-muted-foreground" : "shrink-0 text-sm text-muted-foreground"} aria-live="polite">{compact ? <><span className="lg:hidden">{value.length}/{MAX_ALERT_SIGNALS}</span><span className="max-lg:hidden">{value.length} of {MAX_ALERT_SIGNALS} selected</span></> : `${value.length} of ${MAX_ALERT_SIGNALS} selected`}</span>
      </div>
      <div className="mb-2 flex flex-wrap gap-2" role="group" aria-label="Selected indicators">
        {value.map(k => <button type="button" key={k} className={`${compact ? alertCompactChoiceClass : alertChoiceClass} flex items-center gap-2 border-primary bg-primary/15`} aria-label={`Remove ${SIGNAL_LABELS[k] ?? k}`} onClick={() => toggle(k)}>
          {SIGNAL_LABELS[k] ?? k}<X className="size-3.5" aria-hidden="true" />
        </button>)}
      </div>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button type="button" aria-label="Search indicators" className={compact ? "flex h-9 w-full items-center gap-2 rounded-[10px] border border-border bg-background px-3 text-left text-sm text-muted-foreground focus-visible:outline-2 focus-visible:outline-primary" : "flex h-11 w-full items-center gap-3 rounded-[10px] border border-border bg-background px-3.5 text-left text-muted-foreground focus-visible:outline-2 focus-visible:outline-primary"}>
            <Search className="size-4" aria-hidden="true" /><span className="flex-1">{compact ? <><span className="lg:hidden">Search</span><span className="max-lg:hidden">Search indicators</span></> : "Search indicators"}</span><ChevronDown aria-hidden="true" className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] rounded-xl p-1">
          <Command>
            <CommandInput placeholder="Search indicators" aria-label="Find an indicator" />
            <CommandList className={compact ? "max-h-60" : "max-h-80"}>
              <CommandEmpty>No indicators match that search.</CommandEmpty>
              {GROUPS.map(group => <CommandGroup key={group.label} heading={group.label}>
                {group.keys.filter(k => SIGNAL_KEYS.includes(k)).map(k => <CommandItem key={k} value={`${SIGNAL_LABELS[k]} ${k}`} disabled={!value.includes(k) && value.length >= MAX_ALERT_SIGNALS} onSelect={() => toggle(k)}
                  className="gap-3 rounded-lg py-2.5 data-[selected=true]:bg-primary/15 data-[selected=true]:text-foreground" title={SIGNAL_RULES[k]}>
                  <span className="w-4 text-primary" aria-hidden="true">{value.includes(k) ? <Check className="size-4" /> : "+"}</span>
                  <span className="min-w-0 flex-1">{SIGNAL_LABELS[k] ?? k}</span>
                  <span className="text-xs text-muted-foreground">{value.includes(k) ? "Selected" : "Add"}</span>
                </CommandItem>)}
              </CommandGroup>)}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <p className={compact ? "mt-1.5 text-xs text-muted-foreground" : "mt-2 text-sm text-muted-foreground"}>{value.length >= MAX_ALERT_SIGNALS ? "That is the maximum. Remove one to add another." : compact ? <><span className="lg:hidden">Up to 5; all selected must agree.</span><span className="max-lg:hidden">Pick up to five. A buy or rotation needs every selected indicator to agree.</span></> : "Pick up to five. A buy or rotation needs every selected indicator to agree."}</p>
    </div>
  );
}