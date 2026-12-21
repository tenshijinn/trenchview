import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { IChartApi, UTCTimestamp } from "lightweight-charts";
import { ExternalLink, Newspaper, Wallet } from "lucide-react";
import type { Candle } from "@/lib/indicators";
import { compactAmount, compactUsd, heldByText, newsByCandle, type Holding, type NewsItem } from "@/lib/tracking";
import { track } from "@/lib/track";
import type { AnalyticsEvent } from "@/lib/analytics-events";

/** Counts a panel as opened once it has stayed open briefly, so a mouse passing over it is not counted. */
function useOpenCount(open: boolean, event: AnalyticsEvent) {
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => track(event), 700);
    return () => window.clearTimeout(timer);
  }, [open, event]);
}

type Side = { id: string; symbol: string };

const NEWS_POP_AFTER_MS = 1000;
const NEWS_POP_STAGGER_MS = 45;

/** Opens on mouse hover and toggles on tap, so phones are not closed again by the synthetic hover before a click. */
function useHoverTap() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const mouse = useRef(false);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  return {
    open, ref, close: () => setOpen(false),
    wrapper: {
      onPointerEnter: (e: React.PointerEvent) => { mouse.current = e.pointerType === "mouse"; if (mouse.current) setOpen(true); },
      onPointerLeave: (e: React.PointerEvent) => { if (e.pointerType === "mouse") setOpen(false); },
    },
    trigger: { onClick: () => setOpen((o) => (mouse.current ? true : !o)), "aria-expanded": open },
  };
}

function HeldByPill({ side, holders, align, onManage }: { side: Side; holders: Holding[]; align: "left" | "right"; onManage: () => void }) {
  const { open, ref, wrapper, trigger, close } = useHoverTap();
  useOpenCount(open, "holders_opened");
  const text = heldByText(side.symbol, holders);
  if (!text) return null;
  return <div ref={ref} {...wrapper} className={`pointer-events-auto absolute bottom-7 max-w-[47%] ${open ? "z-50" : "z-20"} ${align === "left" ? "left-2" : "right-2"}`}>
    {open ? <div className={`absolute bottom-full w-60 max-w-[80vw] pb-1.5 ${align === "left" ? "left-0" : "right-0"}`}>
      <div role="dialog" aria-label={`Tracked wallets holding ${side.symbol}`} className="rounded-lg border border-border bg-panel p-2 text-xs shadow-panel">
        <p className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{side.symbol} · tracked holders</p>
        <ul className="max-h-44 overflow-y-auto">
          {holders.map((h) => <li key={h.address}>
            <a href={`https://solscan.io/account/${h.address}`} target="_blank" rel="noreferrer" title={h.address} className="flex items-center justify-between gap-2 rounded-md px-1 py-1 hover:bg-card">
              <span className="min-w-0 truncate font-semibold text-foreground">{h.label}</span>
              <span className="shrink-0 text-right text-muted-foreground">{h.balance !== null ? `${compactAmount(h.balance)} · ` : ""}<span className="text-foreground">{compactUsd(h.valueUsd)}</span></span>
            </a>
          </li>)}
        </ul>
        <div className="mt-1 flex items-center justify-between gap-2 border-t border-border px-1 pt-1.5 text-[10px] text-muted-foreground">
          <span>Beta · each wallet's top 100 holdings</span>
          <button type="button" onClick={() => { close(); onManage(); }} className="shrink-0 font-semibold text-primary hover:underline">Tracking list</button>
        </div>
      </div>
    </div> : null}
    <button type="button" {...trigger} className="flex h-6 max-w-full items-center gap-1.5 rounded-full border border-border bg-panel/90 px-2 text-[11px] font-medium text-foreground shadow-panel backdrop-blur-sm hover:border-primary">
      <Wallet className="h-3 w-3 shrink-0 text-primary" /><span className="truncate">{text}</span>
    </button>
  </div>;
}

function relativeTime(iso: string) {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (mins < 60) return `${mins}m ago`;
  if (mins < 48 * 60) return `${Math.round(mins / 60)}h ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function NewsMarker({ x, plotWidth, paneHeight, items, symbols, popDelay }: { x: number; plotWidth: number; paneHeight: number; items: NewsItem[]; symbols: Map<string, string>; popDelay: number | null }) {
  const { open, ref, wrapper, trigger } = useHoverTap();
  useOpenCount(open, "news_opened");
  const cardWidth = Math.min(260, Math.max(160, plotWidth - 16));
  // The card stays inside the plot even when its marker sits near an edge.
  const cardLeft = Math.min(Math.max(8 - x, -cardWidth / 2), plotWidth - 8 - cardWidth - x);
  return <div ref={ref} {...wrapper} className={`pointer-events-auto absolute bottom-0.5 ${open ? "z-50" : "z-20"}`} style={{ left: x }}>
    {open ? <div className="absolute bottom-full pb-1.5" style={{ left: cardLeft, width: cardWidth }}>
      <div role="dialog" aria-label="News" style={{ maxHeight: Math.max(96, Math.min(224, paneHeight - 36)) }} className="overflow-y-auto rounded-lg border border-border bg-panel p-2 text-xs shadow-panel">
        {items.map((n) => <a key={n.url} href={n.url} target="_blank" rel="noreferrer" className="block rounded-md px-1 py-1.5 hover:bg-card">
          <span className="line-clamp-3 font-medium leading-snug text-foreground">{n.title}</span>
          <span className="mt-0.5 flex items-center gap-1 text-[10px] text-muted-foreground">
            <span className="min-w-0 truncate">{[n.coins.map((c) => symbols.get(c)).filter(Boolean).join(" · "), n.source, relativeTime(n.postedAt)].filter(Boolean).join(" · ")}</span>
            <ExternalLink className="h-2.5 w-2.5 shrink-0" />
          </span>
        </a>)}
      </div>
    </div> : null}
    <button type="button" {...trigger} aria-label={`${items.length} news ${items.length === 1 ? "article" : "articles"}`}
      style={popDelay === null ? undefined : { animationDelay: `${popDelay}ms` }}
      className={`${popDelay === null ? "" : "tv-news-pop "}flex h-[18px] min-w-[18px] -translate-x-1/2 items-center justify-center rounded-full border bg-panel px-1 text-[9px] font-bold leading-none shadow-panel ${open ? "border-primary text-primary" : "border-border text-muted-foreground hover:border-primary hover:text-primary"}`}>
      {items.length > 1 ? items.length : <Newspaper className="h-2.5 w-2.5" />}
    </button>
  </div>;
}

/**
 * Tyranno Trenches beta overlays inside the main chart pane: "held by" labels bottom-left (Token A) and
 * bottom-right (Token B), and news circles along the bottom edge at each article's candle.
 */
export function TyranoOverlays({ chart, candles, bucket, a, b, holders, news, onManage }: {
  chart: IChartApi | null; candles: Candle[]; bucket: number; a: Side | null; b: Side | null;
  holders: Record<string, Holding[]>; news: NewsItem[]; onManage: () => void;
}) {
  const groups = useMemo(() => newsByCandle(candles.map((c) => c.time as number), bucket, news), [candles, bucket, news]);
  const [layout, setLayout] = useState<{ width: number; height: number; marks: { x: number; items: NewsItem[] }[] }>({ width: 0, height: 0, marks: [] });
  // News circles pop up from the bottom edge one second after the candles appear; later pans and zooms show them at once.
  const shownAt = useRef(0);
  const intro = useRef<{ delay: number } | null>(null);
  const introTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [introDone, setIntroDone] = useState(false);
  useEffect(() => {
    shownAt.current = performance.now();
    return () => { if (introTimer.current) clearTimeout(introTimer.current); };
  }, []);
  useEffect(() => {
    if (!chart) return;
    let frame = 0, lastTick = 0;
    const update = (now: number) => {
      if (now - lastTick > 100) {
        lastTick = now;
        const width = chart.timeScale().width(), height = chart.paneSize().height;
        const marks: { x: number; items: NewsItem[] }[] = [];
        for (const g of groups) {
          const raw = chart.timeScale().timeToCoordinate(g.time as UTCTimestamp);
          if (raw == null || raw < 0 || raw > width) continue;
          // The newest candle sits at the plot's edge; keep its circle fully inside.
          const x = Math.min(Math.max(raw, 10), width - 10);
          const prev = marks.at(-1);
          // Neighbouring candles that would overlap share one circle.
          if (prev && x - prev.x < 22) prev.items = [...g.items, ...prev.items];
          else marks.push({ x: Math.round(x), items: g.items });
        }
        if (marks.length && !intro.current) {
          const delay = Math.max(0, NEWS_POP_AFTER_MS - (performance.now() - shownAt.current));
          intro.current = { delay };
          introTimer.current = setTimeout(() => setIntroDone(true), delay + NEWS_POP_STAGGER_MS * marks.length + 600);
        }
        const next = { width, height, marks };
        setLayout((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
      }
      frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [chart, groups]);
  const symbols = useMemo(() => new Map([a, b].flatMap((s) => (s ? [[s.id, s.symbol] as const] : []))), [a, b]);
  if (!layout.width || !layout.height) return null;
  const pills: ReactNode[] = [];
  if (a) pills.push(<HeldByPill key={"a" + a.id} side={a} holders={holders[a.id] ?? []} align="left" onManage={onManage} />);
  if (b) pills.push(<HeldByPill key={"b" + b.id} side={b} holders={holders[b.id] ?? []} align="right" onManage={onManage} />);
  return <div data-chart-ui data-snapshot-exclude="true" className="pointer-events-none absolute left-0 top-0" style={{ width: layout.width, height: layout.height }}>
    {layout.marks.map((m, i) => <NewsMarker key={m.x} popDelay={introDone || !intro.current ? null : intro.current.delay + i * NEWS_POP_STAGGER_MS} x={m.x} plotWidth={layout.width} paneHeight={layout.height} items={m.items} symbols={symbols} />)}
    {pills}
  </div>;
}
