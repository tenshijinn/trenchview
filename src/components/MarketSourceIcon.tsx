import { SOURCE_NAMES, type MarketSource } from "@/lib/market-sources";

/** Compact brand glyph; title distinguishes discovery from actual candle provenance. */
export function MarketSourceIcon({ source, listing = false }: { source?: MarketSource | null; listing?: boolean }) {
  if (!source) return null;
  const label = `${listing ? "Listed by" : "Price source:"} ${SOURCE_NAMES[source]}`;
  return <span title={label} aria-label={label} className={`inline-flex h-3.5 w-3.5 shrink-0 align-middle ${source === "binance" ? "text-source-binance" : source === "hyperliquid" ? "text-source-hyperliquid" : "text-source-coingecko"}`}>
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-full w-full">
      {source === "binance" ? <path d="m12 1 4 4-4 4-4-4Zm0 7 4 4-4 4-4-4ZM1 12l4-4 4 4-4 4Zm14 0 4-4 4 4-4 4Zm-3 3 4 4-4 4-4-4Z" />
        : source === "hyperliquid" ? <path d="M2 12C2 5 6 3 9 7c2 3 4 3 6 0 4-5 7-1 7 5s-3 10-7 5c-2-3-4-3-6 0-3 4-7 2-7-5Z" />
        : <><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M6 14c0-5 2-8 7-8 4 0 6 3 5 6l-5 1-2 4-5-1Z" /><circle cx="14" cy="9" r="1" className="fill-card" /></>}
    </svg>
  </span>;
}