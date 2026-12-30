/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useNavigate } from "@tanstack/react-router";
import {
  Check,
  ChevronDown,
  MousePointer2,
  Eraser,
  Maximize2,
  Minus,
  ArrowLeftRight,
  Ruler,
  Smile,
  Square,
  TrendingUp,
  Type,
  Undo2,
  FlaskConical,
  Search,
  Star,
  Ellipsis,
  Clock,
  Users,
  SlidersHorizontal,
  BellPlus,
  Pencil,
  Copy,
  Trash2,
  History,
} from "lucide-react";
import { Popover } from "./Popover";
import { TokenPicker } from "./TokenPicker";
import { AssetKindSwitch, TyranoToggle } from "./tyrano/TyranoControls";
import { LpPicker } from "./tyrano/LpPicker";
import { LpStatsStrip } from "./tyrano/LpStatsStrip";
import type { LpPool, LpStats } from "@/lib/lp";
import { getLpChart, getLpPools } from "@/lib/lp.functions";
import { MarketSourceIcon } from "./MarketSourceIcon";
import { coinGeckoId, type MarketSource } from "@/lib/market-sources";
import { AccountButton } from "./AccountButton";
import { McpConnectButton } from "./McpSetupDialog";
import { BacktestPanel } from "./BacktestPanel";
import { WatchlistDock, type DockTab } from "./WatchlistDock";
import { TyranoOverlays } from "./tyrano/TyranoOverlays";
import { TrackingPanel } from "./tyrano/TrackingPanel";
import { TyranoWatermark } from "./tyrano/TyranoWatermark";
import { useTracking } from "@/hooks/useTracking";
import { CommunityPanel } from "./CommunityPanel";
import { ChartCallPins } from "./ChartCallPins";
import { ShareCallDialog } from "./ShareCallDialog";
import { AddAlertDialog } from "./AddAlertDialog";
import type { StopAtr } from "@/lib/stop-levels";
import { ChartSwapCard } from "./ChartSwapCard";
import { AuthDialog } from "./AuthDialog";
import { XIcon } from "./XIcon";
import { Button } from "@/components/ui/button";
import { useChartCalls } from "@/hooks/useChartCalls";
import { captureChart } from "@/lib/chart-snapshot";
import { candleTimeForPost, callsForChart, type ChartCall } from "@/lib/community";
import { listWatchlist, addWatch, removeWatch, type WatchItem } from "@/lib/watchlist.functions";
import { useAuth } from "@/hooks/useAuth";
import { useChartTelemetry } from "@/hooks/useChartTelemetry";
import { toast } from "sonner";
import { CHART_THEME, PALETTES, paletteFor } from "@/lib/chart-palettes";
import { cachedMarket, storeMarket, TIMEFRAMES, type Token } from "@/lib/market";
import { DEFAULT_HISTORY_RANGE, HISTORY_RANGES, rangeAllowed, readHistoryRange, resolveRange, saveHistoryRange } from "@/lib/history-range";
import { getMarketTokens, getRatioCandles } from "@/lib/market.functions";
import { chartCacheKey, readChartCache, writeChartCache } from "@/lib/chart-cache";
import { applyFeedRelink, checkFeedRelink } from "@/lib/feed-relink.functions";
import type { FeedRelink } from "@/lib/feed-relink";
import { BrandLogo, brandLogoMark } from "./BrandLogo";
import { ChartLoadingOrb } from "./ChartLoadingOrb";
import { ChartReplayBar, type ReplaySaving } from "./ChartReplayBar";
import { BacktestPnlBadge } from "./BacktestPnlBadge";
import { clipPlan, cutCandles, pnlText, REPLAY_BASE_MS, REPLAY_MIN_INDEX, replayIndex, type ClipKind } from "@/lib/chart-replay";
import type { FramePainter } from "@/lib/replay-export";

import { isSignalKey, runBacktest } from "@/lib/backtest";
import { tradeLevels } from "@/lib/trade-levels";
import type { Candle } from "@/lib/indicators";
import { usdAnchor } from "@/lib/usd-anchor";
import { readIndicatorPreferences, saveIndicatorPreferences } from "@/lib/indicator-preferences";
import {
  adx,
  autoFib,
  bollinger,
  ema,
  macd,
  rsi,
  sma,
  srLevels,
  supertrend,
  vwapBands,
} from "@/lib/indicators";

type Point = { time: number; price: number };
type Drawing =
  | { id: string; type: "trend" | "ruler" | "rect"; p1: Point; p2: Point }
  | { id: string; type: "hline"; p1: Point; p2?: undefined }
  | { id: string; type: "text" | "emoji"; p1: Point; p2?: undefined; content: string };

const TEXT_FONT = "600 13px 'IBM Plex Sans', sans-serif";
const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2);
function distToSeg(x: number, y: number, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len)) : 0;
  return Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy));
}

const INDICATORS = [
  { k: "ema", label: "EMA (21 / 55)", pane: "main" },
  { k: "sma", label: "SMA (200)", pane: "main" },
  { k: "bb", label: "Bollinger Bands", pane: "main" },
  { k: "supertrend", label: "Supertrend", pane: "main" },
  { k: "usd-anchor", label: "USD Anchor", pane: "main" },
  { k: "vwap", label: "VWAP Bands", pane: "main" },
  { k: "sr", label: "Support & Resistance", pane: "main" },
  { k: "fib", label: "Auto Fibonacci", pane: "main" },
  { k: "rsi", label: "RSI (14)", pane: "sub" },
  { k: "macd", label: "MACD (12, 26, 9)", pane: "sub" },
  { k: "adx", label: "ADX / DI (14)", pane: "sub" },
] as const;

const TOOLS = [
  { k: "cursor", label: "Cursor", Icon: MousePointer2 },
  { k: "trend", label: "Trend line", Icon: TrendingUp },
  { k: "hline", label: "Horizontal line", Icon: Minus },
  { k: "rect", label: "Rectangle", Icon: Square },
  { k: "ruler", label: "Measure move", Icon: Ruler },
  { k: "text", label: "Text label", Icon: Type },
  { k: "emoji", label: "Sticker", Icon: Smile },
] as const;

/** Phone-only floating cards that open above the bottom dock. */
const SHEET_BOX = "max-sm:absolute max-sm:inset-x-0 max-sm:bottom-full max-sm:mb-2 max-sm:rounded-[22px] max-sm:border max-sm:border-border max-sm:bg-popover max-sm:p-3.5 max-sm:shadow-panel";
const SHEET_TILE = "flex h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border px-1 text-[10px] font-medium";
const SHEET_ROW = "flex h-[46px] min-w-0 items-center gap-2 rounded-[14px] border px-3 text-[13px] font-medium";

/** Chart internals read hex mirrors of the design tokens (canvas can't parse oklch). */
const themeColors = (dark: boolean) => CHART_THEME[dark ? "dark" : "light"];

export function ChartWorkspace({
  initialA,
  initialB,
}: {
  initialA: string | undefined;
  initialB: string | undefined;
}) {
  const mainRef = useRef<HTMLDivElement>(null);
  const subRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stFillRef = useRef<{
    points: { time: number; st: number; mid: number; up: boolean }[];
    up: string;
    down: string;
  } | null>(null);

  const libRef = useRef<any>(null);
  const chartRef = useRef<any>(null);
  const seriesRef = useRef<any>(null);
  const subChartRef = useRef<any>(null);
  const extrasRef = useRef<{ main: any[]; sub: any[]; lines: any[] }>({
    main: [],
    sub: [],
    lines: [],
  });

  const [ready, setReady] = useState(false);
  const [dark, setDark] = useState(true);
  const [sheet, setSheet] = useState<null | "pair" | "tf" | "ind" | "draw" | "more">(null);
  const [palette, setPalette] = useState("classic");
  const [universe, setUniverse] = useState<Token[]>([]);
  const [gainers, setGainers] = useState<Token[]>([]);
  const { user, loading: authLoading, revision: authRevision } = useAuth();
  const [access, setAccess] = useState({ identity: "", revision: -1, member: false });
  const identity = user?.id ?? "";
  const member = !authLoading && access.identity === identity && access.revision === authRevision && access.member;
  const [tyranoMode, setTyranoMode] = useState(false);
  /** Times the visitor switched Tyranno Trenches on in this visit; each one replays the laser burst. */
  const [laserBurst, setLaserBurst] = useState(0);
  const [assetKind, setAssetKind] = useState<"tokens" | "lps">("tokens");
  const [modeRestored, setModeRestored] = useState(false);
  const lpMode = tyranoMode && assetKind === "lps";
  useEffect(() => {
    try {
      const saved = localStorage.getItem("tv-tyrano-mode");
      setTyranoMode(saved === "tokens" || saved === "lps");
      setAssetKind(saved === "lps" ? "lps" : "tokens");
    } catch { /* Storage can be unavailable in private browsers. */ }
    setModeRestored(true);
  }, []);
  useEffect(() => {
    if (!modeRestored) return;
    try { localStorage.setItem("tv-tyrano-mode", tyranoMode ? assetKind : "off"); } catch { /* Optional preference. */ }
  }, [tyranoMode, assetKind, modeRestored]);

  const [hideBridged, setHideBridged] = useState(true);
  const [pickA, setTokenA] = useState<Token | null>(null);
  const [pickB, setTokenB] = useState<Token | null>(null);
  /* ---------- Tyrano LPs: the chart reads the selected pools as its two assets ---------- */
  const [lpA, setLpA] = useState<LpPool | null>(null);
  const [lpB, setLpB] = useState<LpPool | null>(null);
  const [lpPools, setLpPools] = useState<LpPool[]>([]);
  const [lpList, setLpList] = useState<{ loading: boolean; error: string | null }>({ loading: false, error: null });
  const [lpStats, setLpStats] = useState<{ a: LpStats | null; b: LpStats | null }>({ a: null, b: null });
  const lpToken = (p: LpPool | null): Token | null =>
    p ? { id: `lp:${p.id}`, symbol: p.name.replace(/\s+/g, ""), name: `${p.dex} · ${p.network}`, image: p.image, chg: p.chg24h } : null;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const tokenA = useMemo(() => (lpMode ? lpToken(lpA) : pickA), [lpMode, lpA?.id, pickA]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const tokenB = useMemo(() => (lpMode ? lpToken(lpB) : pickB), [lpMode, lpB?.id, pickB]);
  /** Tokens are cashtags; pools are plain pair names. */
  const tag = (symbol: string) => (lpMode ? symbol : `$${symbol}`);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("tv-tyrano-lps") ?? "null") as { a?: LpPool | null; b?: LpPool | null } | null;
      if (saved?.a?.id) setLpA(saved.a);
      if (saved?.b?.id) setLpB(saved.b);
    } catch { /* Optional preference. */ }
  }, []);
  useEffect(() => {
    if (!lpA && !lpB) return;
    try { localStorage.setItem("tv-tyrano-lps", JSON.stringify({ a: lpA, b: lpB })); } catch { /* Optional preference. */ }
  }, [lpA, lpB]);
  /** True when the user switched into LPs in this visit, as opposed to the mode being restored on load. */
  const lpSwitchedRef = useRef(false);
  const lpModeSeenRef = useRef<boolean | null>(null);
  useEffect(() => {
    if (!modeRestored) return;
    if (lpModeSeenRef.current === false && lpMode) lpSwitchedRef.current = true;
    lpModeSeenRef.current = lpMode;
  }, [lpMode, modeRestored]);
  useEffect(() => {
    if (!lpMode || authLoading) return;
    let cancelled = false;
    setLpList({ loading: true, error: null });
    getLpPools()
      .then((r) => {
        if (cancelled) return;
        setLpPools(r.pools);
        setLpList({ loading: false, error: r.error });
        // Switching to LPs charts the top two trending pools; a reload keeps the saved pair.
        const [top, next] = r.pools.filter((p) => !p.locked);
        if (!top || !next) return;
        if (lpSwitchedRef.current) { setLpA(top); setLpB(next); }
        else {
          setLpA((cur) => cur ?? top);
          setLpB((cur) => cur ?? next);
        }
        lpSwitchedRef.current = false;
      })
      .catch(() => { if (!cancelled) setLpList({ loading: false, error: "Pool data is unavailable right now." }); });
    return () => { cancelled = true; };
  }, [lpMode, member, authLoading, identity, authRevision]);
  const [watch, setWatch] = useState<WatchItem[]>([]);
  const [dockOpen, setDockOpen] = useState(false);
  const [dockTab, setDockTab] = useState<DockTab>("watchlist");
  const [showCommunity, setShowCommunity] = useState(false);
  const [focusedCall, setFocusedCall] = useState<string | null>(null);
  const [selectedCall, setSelectedCall] = useState<ChartCall | null>(null);
  const [pendingCall, setPendingCall] = useState<ChartCall | null>(null);
  const navigate = useNavigate();
  const [expandCalls, setExpandCalls] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareTab, setShareTab] = useState<"post" | "existing">("post");
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const snapshotRef = useRef<HTMLDivElement>(null);
  const community = useChartCalls(user?.id, tokenA?.id, tokenB?.id, showCommunity);
  /* Tyranno Trenches beta: tracked-wallet holders and coin news, for tokens only. */
  const trackingOn = tyranoMode && !lpMode;
  const { tracking, news, refresh: refreshTracking } = useTracking(trackingOn, user?.id, tokenA?.id, tokenB?.id);
  const visibleCalls = useMemo(() => {
    const calls = callsForChart(community.entries, tokenA?.id, tokenB?.id, user?.id, showCommunity);
    if (selectedCall && focusedCall === selectedCall.id && selectedCall.token_a === tokenA?.id && selectedCall.token_b === tokenB?.id && !calls.some(c => c.id === selectedCall.id)) calls.push(selectedCall);
    return calls;
  }, [community.entries, tokenA?.id, tokenB?.id, showCommunity, user?.id, selectedCall, focusedCall]);
  const watchGeneration = useRef(0);
  const loadWatch = useCallback(() => {
    const generation = ++watchGeneration.current;
    if (!user || !member) return setWatch([]);
    listWatchlist().then((r) => {
      if (watchGeneration.current === generation) setWatch(r.items);
    }).catch(() => {});
  }, [user, member]);
  useEffect(() => { loadWatch(); }, [loadWatch, member]);
  useEffect(() => {
    const t = setTimeout(() => window.dispatchEvent(new Event("resize")), 50);
    return () => clearTimeout(t);
  }, [dockOpen]);
  const [tf, setTf] = useState("1d");
  /** Chosen history range key; null is Auto (the timeframe's own window). Deeper ranges exist in Tyranno Trenches mode only. */
  const [rangeKey, setRangeKey] = useState<string | null>(DEFAULT_HISTORY_RANGE);
  const [rangeRestored, setRangeRestored] = useState(false);
  useEffect(() => {
    try { setRangeKey(readHistoryRange(window.localStorage)); } catch { /* Storage can be blocked. */ }
    setRangeRestored(true);
  }, []);
  useEffect(() => {
    if (!rangeRestored) return;
    try { saveHistoryRange(window.localStorage, rangeKey); } catch { /* Optional preference. */ }
  }, [rangeKey, rangeRestored]);
  const tfBucket = TIMEFRAMES.find((t) => t.k === tf)?.bucket ?? 86400;
  const activeRange = resolveRange(rangeKey, tfBucket, tyranoMode);
  const rangeChips = (
    <div role="group" aria-label="History range" className="flex flex-wrap gap-1">
      <button aria-pressed={!activeRange} onClick={() => setRangeKey(null)} title="Each timeframe's standard history"
        className={`h-8 rounded-lg border px-2 font-mono text-xs font-semibold transition-colors ${!activeRange ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:border-primary"}`}>
        Auto
      </button>
      {HISTORY_RANGES.filter((r) => !r.deep || tyranoMode).map((r) => {
        const allowed = rangeAllowed(r, tfBucket, tyranoMode);
        const on = activeRange?.k === r.k;
        return (
          <button key={r.k} aria-pressed={on} disabled={!allowed} onClick={() => setRangeKey(r.k)}
            title={allowed ? `Show the last ${r.label === "All" ? "available history" : r.label}` : "Not available for this candle size"}
            className={`h-8 rounded-lg border px-2 font-mono text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground enabled:hover:border-primary"}`}>
            {r.label}
          </button>
        );
      })}
    </div>
  );
  const [allCandles, setCandles] = useState<Candle[]>([]);
  /* Candle replay hides everything after the chosen candle, so every reader of `candles`
     (indicators, backtest, PnL, headline) sees only what was known at that candle. */
  const [replayOn, setReplayOn] = useState(false);
  const [replayTime, setReplayTime] = useState<number | null>(null);
  const [replayPicking, setReplayPicking] = useState(false);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const [replaySpeed, setReplaySpeed] = useState(1);
  const [clipSaving, setClipSaving] = useState<ReplaySaving | null>(null);
  // While the start is being picked the whole chart is back on screen, so any candle can be clicked.
  const candles = useMemo(() => (replayOn && !replayPicking ? cutCandles(allCandles, replayTime) : allCandles), [allCandles, replayOn, replayPicking, replayTime]);
  const [priceSources, setPriceSources] = useState<{ a: MarketSource | null; b: MarketSource | null }>({ a: null, b: null });
  const [delistedIds, setDelistedIds] = useState<string[]>([]);
  const delistedSymbols = [tokenA, tokenB].filter(t => t && (t.delisted || delistedIds.includes(t.id))).map(t => t?.symbol).join(" / ");
  const [loadedChart, setLoadedChart] = useState("");
  const [relinks, setRelinks] = useState<FeedRelink[]>([]);
  const [relinking, setRelinking] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "error" | "empty">("idle");
  const [active, setActive] = useState<string[]>([]);
  const [indicatorPreferencesLoaded, setIndicatorPreferencesLoaded] = useState(false);
  useEffect(() => {
    try {
      setActive(readIndicatorPreferences(window.localStorage, INDICATORS.map(({ k }) => k)));
    } catch {
      // Accessing localStorage itself can be blocked by browser privacy settings.
    }
    setIndicatorPreferencesLoaded(true);
  }, []);
  useEffect(() => {
    if (!indicatorPreferencesLoaded) return;
    try {
      saveIndicatorPreferences(window.localStorage, active);
    } catch {
      // Keep indicators interactive even when browser storage is blocked.
    }
  }, [active, indicatorPreferencesLoaded]);
  const anchorPoints = useMemo(() => usdAnchor(candles), [candles]);
  const anchorEnabled = active.includes("usd-anchor");
  const anchorLast = anchorPoints.at(-1);
  const [tool, setTool] = useState<string>("cursor");
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [menu, setMenu] = useState<null | "ind" | "pal" | "tf" | "more" | "ind-m">(null);
  const [backtestOpen, setBacktestOpen] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [stopLoss, setStopLoss] = useState<StopAtr>(0);
  const resetZoom = () => {
    const c = chartRef.current;
    if (!c) return;
    c.priceScale("right").applyOptions({ autoScale: true });
    c.timeScale().resetTimeScale?.();
    c.timeScale().fitContent();
  };

  const pendingRef = useRef<Point | null>(null);
  const hoverRef = useRef<{ x: number; y: number } | null>(null);
  const drawingsRef = useRef<Drawing[]>([]);
  drawingsRef.current = drawings;
  const draftRef = useRef<Drawing | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedRef = useRef<string | null>(null);
  selectedRef.current = selectedId;
  const blockMouseRef = useRef(false);
  const [editing, setEditing] = useState<null | { id: string; type: "text" | "emoji"; p1: Point; value: string; x: number; y: number; isNew: boolean }>(null);

  /* ---------- theme ---------- */
  useEffect(() => {
    const saved = localStorage.getItem("tv-theme");
    if (saved === "light") setDark(false);
    const p = localStorage.getItem("tv-palette");
    if (p) setPalette(p);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("light", !dark);
    localStorage.setItem("tv-theme", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    localStorage.setItem("tv-palette", palette);
  }, [palette]);

  /* ---------- market tokens ---------- */
  const loadedPair = useRef<string | null>(null);
  useEffect(() => {
    if (authLoading) return;
    const cached = cachedMarket();
    const cachedAll = [...cached.gainers, ...cached.rest];
    if (cachedAll.length) {
      setGainers(cached.gainers);
      setUniverse(cachedAll);
    }
    let cancelled = false;

    const fallbackToken = (id: string): Token => ({
      id,
      symbol: id.startsWith("hl:") ? id.split(":").slice(2).join(":") : id.toUpperCase(),
      name: id,
      image: "",
      chg: null,
      remote: true,
    });


    void getMarketTokens()
      .then((m) => {
        if (cancelled) return;
        setAccess({ identity, revision: authRevision, member: m.member });
        const all = [...m.gainers, ...m.rest];
        if (!all.length) return;
        setGainers(m.gainers);
        setUniverse(all);
        storeMarket(m);
        const linkA = initialA ? all.find((coin) => coin.id === coinGeckoId(initialA)) : undefined;
        const linkB = initialB ? all.find((coin) => coin.id === coinGeckoId(initialB)) : undefined;
        const usable = (t: Token | undefined) =>
          !!t && (m.member || !t.locked);
        const pairKey = JSON.stringify([initialA, initialB]);
        const preserve = loadedPair.current === pairKey;
        loadedPair.current = pairKey;
        const linked = linkA && linkB && usable(linkA) && usable(linkB);
        const offList = m.member && initialA && initialB;
        const defaultA = linked ? linkA : offList ? linkA ?? fallbackToken(initialA) : m.gainers[0] ?? all[0] ?? null;
        const defaultB = linked ? linkB : offList ? linkB ?? fallbackToken(initialB) : m.gainers[1] ?? all[1] ?? null;
        // Rechecking access must not replace the pair the visitor is working on.
        const keep = (current: Token | null, fallback: Token | null) => {
          const fresh = all.find(t => t.id === current?.id);
          return preserve && current && (m.member || usable(fresh)) ? fresh ?? current : fallback;
        };
        setTokenA(current => keep(current, defaultA));
        setTokenB(current => keep(current, defaultB));
      })
      .catch(() => {
        if (cancelled) return;
        setTokenA(cachedAll[0] ?? null);
        setTokenB(cachedAll[1] ?? null);
      });

    return () => {
      cancelled = true;
    };
  }, [initialA, initialB, authLoading, identity, authRevision]);


  /* ---------- chart bootstrap (browser only) ---------- */
  useEffect(() => {
    let disposed = false;
    (async () => {
      const lib = await import("lightweight-charts");
      if (disposed || !mainRef.current || !subRef.current) return;
      libRef.current = lib;
      const opts = { autoSize: true, ...themeOptions() };
      const chart = lib.createChart(mainRef.current, opts as any);
      const series = chart.addCandlestickSeries(candleColors(palette));
      const sub = lib.createChart(subRef.current, opts as any);
      chartRef.current = chart;
      seriesRef.current = series;
      subChartRef.current = sub;

      // One-way sync: the main chart drives the indicator pane. Letting the
      // sub pane push its range back hijacks the main view while it mounts.
      chart.timeScale().subscribeVisibleLogicalRangeChange((r: any) => {
        if (r) sub.timeScale().setVisibleLogicalRange(r);
        redraw();
      });
      setReady(true);
    })();
    return () => {
      disposed = true;
      chartRef.current?.remove();
      subChartRef.current?.remove();
      chartRef.current = null;
      subChartRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- data ---------- */
  useEffect(() => {
    if (authLoading || !rangeRestored) return;
    if (lpMode && (!lpA || !lpB)) {
      // Never leave the previous token chart under an incomplete pool selection.
      setCandles([]);
      setPriceSources({ a: null, b: null });
      setLpStats({ a: null, b: null });
      setStatus("idle");
      return;
    }
    if (!tokenA || !tokenB || tokenA.id === tokenB.id) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const cacheKey = chartCacheKey({
      a: tokenA.id,
      b: tokenB.id,
      tf,
      range: activeRange?.k ?? "auto",
      deep: tyranoMode,
      access: `${member ? "member" : "free"}:${identity || "anonymous"}`,
    });
    // A recent chart stays on screen while its fresh copy loads; only cold loads show the orb.
    const cached = lpMode ? null : readChartCache(cacheKey);
    if (cached) {
      setCandles(cached.candles);
      setPriceSources({ a: cached.sourceA, b: cached.sourceB });
      setDelistedIds(cached.delistedIds);
      setLoadedChart(JSON.stringify([tokenA.id, tokenB.id, tf]));
      setStatus("idle");
    } else {
      setStatus("loading");
      setCandles([]);
      setPriceSources({ a: null, b: null });
      setDelistedIds([]);
    }
    setLpStats({ a: null, b: null });

    const request = lpMode && lpA && lpB
      ? () => getLpChart({ data: { a: lpA.id, b: lpB.id, tf, ...(activeRange ? { range: activeRange.k } : {}) } }).then((r) => {
          if (!cancelled) {
            setLpStats(r.stats);
            // Refresh the saved pools' TVL and volume without changing which pools are selected.
            if (r.pools.a) setLpA(r.pools.a);
            if (r.pools.b) setLpB(r.pools.b);
          }
          return { candles: r.candles, sourceA: null, sourceB: null, delistedIds: [] as string[] };
        })
      : () => getRatioCandles({ data: { a: tokenA.id, b: tokenB.id, tf, ...(activeRange ? { range: activeRange.k, deep: tyranoMode } : {}) } });

    const load = (attempt: number) => {
      request()
        .then((result) => {
          const c = result.candles;
          if (cancelled) return;
          setPriceSources({ a: result.sourceA, b: result.sourceB });
          setDelistedIds(result.delistedIds);
          if (c.length) {
            if (!lpMode) writeChartCache(cacheKey, { candles: c, sourceA: result.sourceA, sourceB: result.sourceB, delistedIds: result.delistedIds });
            setCandles(c);
            setLoadedChart(JSON.stringify([tokenA.id, tokenB.id, tf]));
            setStatus("idle");
          } else if (cached) {
            // A background refresh returning nothing must not blank a chart that was already usable.
            setCandles(cached.candles);
            setStatus("idle");
          } else if (attempt < 1 && !result.delistedIds.length) {
            timer = setTimeout(() => load(attempt + 1), 4000);
          } else {
            setCandles([]);
            setStatus("empty");
          }
        })
        .catch(() => {
          if (cancelled || cached) return;
          // Price data can be briefly rate limited — retry quietly a few times.
          if (attempt < 5) {
            timer = setTimeout(() => load(attempt + 1), 5000 * (attempt + 1));
          } else {
            setStatus("error");
          }
        });
    };
    load(0);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenA, tokenB, tf, lpMode, activeRange?.k, rangeRestored, authLoading, identity, authRevision, member, tyranoMode]);

  /* ---------- removed listings: offer the price-verified successor ---------- */
  const lastCandleTime = allCandles[allCandles.length - 1]?.time;
  const feedStopped = status === "empty" || (status === "idle" && lastCandleTime !== undefined && Date.now() / 1000 - lastCandleTime > 3 * 86400);
  useEffect(() => {
    setRelinks([]);
    if (!feedStopped || !member || lpMode || !tokenA || !tokenB) return;
    let cancelled = false;
    checkFeedRelink({ data: { assets: [tokenA, tokenB].map(t => ({ id: t.id, symbol: t.symbol })) } })
      .then(found => { if (!cancelled) setRelinks(found); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [feedStopped, member, lpMode, tokenA, tokenB]);
  const applyRelink = async (relink: FeedRelink) => {
    setRelinking(true);
    try {
      const { replacement } = await applyFeedRelink({ data: { id: relink.id, symbol: relink.symbol } });
      const next = universe.find(t => t.id === replacement.id) ?? replacement;
      if (tokenA?.id === relink.id) setTokenA(next);
      if (tokenB?.id === relink.id) setTokenB(next);
      loadWatch();
      toast.success(`${relink.symbol} now uses its current listing`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't update this asset");
    } finally {
      setRelinking(false);
    }
  };

  /* ---------- theme / palette options ---------- */
  function themeOptions() {
    const t = themeColors(dark);
    return {
      localization: { locale: "en-US" },
      layout: {
        // Keep the chart canvas transparent so the branded watermark remains
        // behind the bars while the surrounding workspace supplies the surface.
        background: { color: "transparent" },
        attributionLogo: false,
        textColor: t.dim,
        fontFamily: "IBM Plex Mono, monospace",
      },
      grid: { vertLines: { color: t.grid }, horzLines: { color: t.grid } },
      rightPriceScale: { borderColor: t.border },
      timeScale: { borderColor: t.border, timeVisible: true, secondsVisible: false },
    };
  }

  function candleColors(pk: string) {
    const p = paletteFor(pk);
    return {
      upColor: p.up,
      downColor: p.down,
      borderUpColor: p.up,
      borderDownColor: p.down,
      wickUpColor: p.up,
      wickDownColor: p.down,
    };
  }

  useEffect(() => {
    if (!ready) return;
    const o = themeOptions();
    chartRef.current?.applyOptions(o);
    subChartRef.current?.applyOptions(o);
    seriesRef.current?.applyOptions(candleColors(palette));
    redraw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, dark, palette]);

  /* ---------- series data ---------- */
  const fittedRef = useRef<Candle[] | null>(null);
  useEffect(() => {
    if (!ready || !seriesRef.current) return;
    seriesRef.current.setData(candles);
    // Refit only for newly loaded history; a replay step must leave the view where it is.
    const refit = fittedRef.current !== allCandles;
    fittedRef.current = allCandles;
    // Fit on the next frame too: the panes can still be resizing on first paint.
    if (refit) chartRef.current.timeScale().fitContent();
    requestAnimationFrame(() => {
      if (refit) chartRef.current?.timeScale().fitContent();
      redraw();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, candles]);

  // Candle colour reflects USD purchasing power, not just relative strength.
  // Do not refit the viewport when toggling this indicator or changing colours.
  useEffect(() => {
    if (!ready || !seriesRef.current) return;
    const states = new Map(anchorPoints.map((p) => [p.time, p]));
    const usdColors = paletteFor("classic");
    seriesRef.current.setData(candles.map((c) => {
      const state = anchorEnabled ? states.get(c.time) : undefined;
      if (!state) return c;
      const color = state.expansion ? usdColors.up : usdColors.down;
      return { ...c, color, borderColor: color, wickColor: color };
    }));
  }, [ready, candles, anchorEnabled, anchorPoints, palette, dark]);

  /* ---------- indicators (stackable) ---------- */
  useEffect(() => {
    if (!ready || !candles.length) return;
    const lib = libRef.current;
    const chart = chartRef.current;
    const sub = subChartRef.current;
    const series = seriesRef.current;
    const ex = extrasRef.current;

    ex.main.forEach((s) => {
      try {
        chart.removeSeries(s);
      } catch {
        /* noop */
      }
    });
    ex.sub.forEach((s) => {
      try {
        sub.removeSeries(s);
      } catch {
        /* noop */
      }
    });
    ex.lines.forEach((pl) => {
      try {
        series.removePriceLine(pl);
      } catch {
        /* noop */
      }
    });
    try {
      series.setMarkers([]);
    } catch {
      /* noop */
    }
    extrasRef.current = { main: [], sub: [], lines: [] };
    if (!lib) return;

    const T = candles.map((c) => c.time);
    const closes = candles.map((c) => c.close);
    const highs = candles.map((c) => c.high);
    const lows = candles.map((c) => c.low);
    const vols = candles.map((c) => c.volume);
    const p = paletteFor(palette);

    const pack = (arr: (number | null)[]) =>
      arr
        .map((v, i) => (v == null || isNaN(v) ? null : { time: T[i]!, value: v }))
        .filter(Boolean) as { time: number; value: number }[];

    const line = (data: any[], color: string, width = 2, onSub = false, title = "") => {
      const target = onSub ? sub : chart;
      const s = target.addLineSeries({
        color,
        lineWidth: width,
        priceLineVisible: false,
        lastValueVisible: onSub || Boolean(title),
        title,
      });
      s.setData(data);
      (onSub ? extrasRef.current.sub : extrasRef.current.main).push(s);
    };

    if (active.includes("ema")) {
      line(pack(ema(closes, 21)), p.line, 2);
      line(pack(ema(closes, 55)), p.line2, 2);
    }
    if (active.includes("sma")) line(pack(sma(closes, 200)), p.line2, 2);
    if (anchorEnabled && anchorPoints.length) {
      line(anchorPoints.map(({ time, value }) => ({ time, value })), p.line, 2, false, "USD Anchor");
    }
    if (active.includes("bb")) {
      const { mid, up, dn } = bollinger(closes, 20, 2);
      line(pack(up), p.line2, 1);
      line(pack(mid), p.line, 1);
      line(pack(dn), p.line2, 1);
    }
    stFillRef.current = null;
    if (active.includes("supertrend")) {
      const { st, dir } = supertrend(highs, lows, closes, 10, 3);
      // One line, coloured by trend; a whitespace point at each flip breaks the
      // line so the bullish and bearish legs never join (TradingView style).
      const fill: { time: number; st: number; mid: number; up: boolean }[] = [];
      for (let i = 0; i < st.length; i++) {
        const v = st[i];
        const d = dir[i];
        if (i === 0 || v == null || d == null || isNaN(v)) {
          continue;
        }
        const c = candles[i]!;
        fill.push({ time: T[i]!, st: v, mid: (c.open + c.close) / 2, up: d > 0 });
      }
      stFillRef.current = { points: fill, up: p.up, down: p.down };

      const markers: any[] = [];
      for (let i = 1; i < dir.length; i++) {
        const d = dir[i];
        const pr = dir[i - 1];
        if (d == null || pr == null || d === pr) continue;
        markers.push(
          d > 0
            ? { time: T[i], position: "belowBar", color: p.up, shape: "arrowUp", text: "Bullish" }
            : { time: T[i], position: "aboveBar", color: p.down, shape: "arrowDown", text: "Bearish" },
        );
      }
      try {
        series.setMarkers(markers);
      } catch {
        /* noop */
      }
    }
    if (active.includes("vwap")) {
      const { v, up, dn } = vwapBands(highs, lows, closes, vols, 2);
      line(pack(up), p.line2, 1);
      line(pack(v), p.line, 2);
      line(pack(dn), p.line2, 1);
    }
    if (active.includes("sr")) {
      const last = closes[closes.length - 1]!;
      srLevels(highs, lows, closes).forEach((L) => {
        extrasRef.current.lines.push(
          series.createPriceLine({
            price: L.price,
            color: L.price >= last ? p.down : p.up,
            lineWidth: Math.min(3, 1 + Math.round(L.touches / 2)),
            axisLabelVisible: true,
            title: (L.price >= last ? "R" : "S") + " ×" + L.touches,
          }),
        );
      });
    }
    if (active.includes("fib")) {
      const fib = autoFib(highs, lows);
      fib?.levels.forEach((f) => {
        extrasRef.current.lines.push(
          series.createPriceLine({
            price: f.price,
            color: f.ratio === 0 || f.ratio === 1 ? p.line : p.line2,
            lineWidth: f.ratio === 0.618 ? 2 : 1,
            lineStyle: f.ratio === 0 || f.ratio === 1 ? 0 : 2,
            axisLabelVisible: true,
            title: f.label,
          }),
        );
      });
    }
    if (active.includes("rsi")) {
      line(pack(rsi(closes, 14)), p.line, 2, true);
      line(T.map((t) => ({ time: t, value: 70 })), p.down, 1, true);
      line(T.map((t) => ({ time: t, value: 30 })), p.up, 1, true);
    }
    if (active.includes("macd")) {
      const m = macd(closes, 12, 26, 9);
      const hist = sub.addHistogramSeries({ priceLineVisible: false, lastValueVisible: false });
      hist.setData(
        m.hist
          .map((v, i) => (v == null ? null : { time: T[i]!, value: v, color: v >= 0 ? p.up : p.down }))
          .filter(Boolean) as any[],
      );
      extrasRef.current.sub.push(hist);
      line(pack(m.macd), p.line, 2, true);
      line(pack(m.signal), p.line2, 1, true);
    }
    if (active.includes("adx")) {
      const a = adx(highs, lows, closes, 14);
      line(pack(a.adx), p.line, 2, true);
      line(pack(a.pdi), p.up, 1, true);
      line(pack(a.mdi), p.down, 1, true);
    }
    requestAnimationFrame(() => {
      const r = chart.timeScale().getVisibleLogicalRange();
      if (r) sub.timeScale().setVisibleLogicalRange(r);
      redraw();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, candles, active, palette, dark, anchorEnabled, anchorPoints]);

  useChartTelemetry({ loadedChart, a: tokenA, b: tokenB, lpMode, tyranno: tyranoMode, tyrannoClicks: laserBurst, timeframe: tf, backtestOpen, dockOpen, dockTab, alertOpen, shareOpen });

  /* ---------- backtest ---------- */
  const signalKeys = useMemo(() => active.filter(isSignalKey), [active]);
  const backtest = useMemo(
    () => (backtestOpen ? runBacktest(candles, signalKeys, stopLoss) : null),
    [backtestOpen, candles, signalKeys, stopLoss],
  );
  const riskLevels = useMemo(
    () => tradeLevels(backtest?.trades ?? [], candles, stopLoss),
    [backtest, candles, stopLoss],
  );
  const riskLevelsRef = useRef(riskLevels);
  riskLevelsRef.current = riskLevels;

  // Runs after the indicator effect, which resets markers.
  useEffect(() => {
    const series = seriesRef.current;
    if (!ready || !series) return;
    const p = paletteFor(palette);
    const marks: any[] = [];
    if (backtest) {
      for (const t of backtest.trades) {
        marks.push({
          time: t.entryTime,
          position: "belowBar",
          color: p.up,
          shape: "arrowUp",
          text: "Buy",
        });
        if (t.exitTime)
          marks.push({
            time: t.exitTime,
            position: "aboveBar",
            color: p.down,
            shape: "arrowDown",
            text: "Sell",
          });
      }
    }
    try {
      series.setMarkers(marks);
    } catch {
      /* noop */
    }
  }, [ready, backtest, palette, candles, active]);

  const showSub = active.some((k) => INDICATORS.find((i) => i.k === k)?.pane === "sub");

  /* ---------- candle replay ---------- */
  const replayAt = replayOn && !replayPicking ? replayIndex(allCandles, replayTime) : allCandles.length - 1;
  const allCandlesRef = useRef(allCandles);
  allCandlesRef.current = allCandles;
  const replayTimeRef = useRef(replayTime);
  replayTimeRef.current = replayTime;
  const clipAbortRef = useRef<AbortController | null>(null);
  const candleDate = (time: number | undefined) =>
    time === undefined ? "" : tfBucket >= 86400 ? new Date(time * 1000).toISOString().slice(0, 10) : `${new Date(time * 1000).toISOString().slice(0, 16).replace("T", " ")} UTC`;
  const seekReplay = useCallback((index: number) => {
    const all = allCandlesRef.current;
    const next = all[Math.min(all.length - 1, Math.max(REPLAY_MIN_INDEX, index))];
    if (!next) return;
    setReplayPicking(false);
    setReplayTime(next.time);
  }, []);
  const stepReplay = useCallback((by: number) => {
    const all = allCandlesRef.current;
    const index = replayIndex(all, replayTimeRef.current) + by;
    if (index >= all.length - 1) setReplayPlaying(false);
    seekReplay(index);
  }, [seekReplay]);
  const exitReplay = useCallback(() => {
    clipAbortRef.current?.abort();
    setReplayOn(false);
    setReplayPicking(false);
    setReplayPlaying(false);
    setReplayTime(null);
  }, []);
  const toggleReplay = () => {
    if (replayOn) { exitReplay(); return; }
    if (status !== "idle" || allCandles.length < 3) { toast.info("Load a chart first, then start the replay."); return; }
    setReplayTime(null);
    setReplayPicking(true);
    setReplayOn(true);
  };
  // A different pair, timeframe or history has different candles, so the replay ends.
  useEffect(() => { exitReplay(); }, [tokenA?.id, tokenB?.id, tf, lpMode, activeRange?.k, exitReplay]);
  useEffect(() => {
    if (!replayPlaying) return undefined;
    const id = window.setInterval(() => stepReplay(1), REPLAY_BASE_MS / replaySpeed);
    return () => window.clearInterval(id);
  }, [replayPlaying, replaySpeed, stepReplay]);
  // Choosing the start: the next click on a candle hides everything after it.
  useEffect(() => {
    const chart = chartRef.current;
    if (!ready || !chart || !replayPicking) return undefined;
    const onClick = (param: { time?: unknown }) => {
      if (typeof param.time === "number") seekReplay(replayIndex(allCandlesRef.current, param.time));
    };
    chart.subscribeClick(onClick);
    return () => chart.unsubscribeClick(onClick);
  }, [ready, replayPicking, seekReplay]);

  /** Backtest strategy return for the chart corner; null until a signal indicator is on. */
  const pnl = backtest && signalKeys.length ? backtest.stats.totalReturn : null;
  const pnlOffsets = useCallback(() => {
    const chart = chartRef.current;
    const main = mainRef.current;
    const area = main?.parentElement;
    if (!chart || !main || !area) return { right: 88, bottom: 36, hidden: true };
    return {
      // A squeezed candle pane has no room for the readout.
      hidden: main.offsetHeight < 96,
      right: (chart.priceScale("right").width() || 80) + 8,
      bottom: area.clientHeight - (main.offsetTop + main.offsetHeight) + (chart.timeScale().height() || 28) + 8,
    };
  }, []);
  const pnlPane = useCallback(() => mainRef.current, []);
  const clipInfoRef = useRef({ pnl: null as number | null, pnlShown: false, date: "" });
  clipInfoRef.current = { pnl, pnlShown: backtestOpen, date: candleDate(candles[candles.length - 1]?.time) };

  /** Saves the replay from the candle on screen to the newest one, sized for X. */
  const saveClip = async (kind: ClipKind) => {
    const chart = chartRef.current;
    const main = mainRef.current;
    const all = allCandlesRef.current;
    const start = replayIndex(all, replayTimeRef.current);
    const first = all[start];
    if (!chart || !main || !first || clipAbortRef.current) return;
    if (all.length - 1 - start < 2) { toast.info("Move the replay back to where the clip should start."); return; }
    setReplayPlaying(false);
    setReplayPicking(false);
    const abort = new AbortController();
    clipAbortRef.current = abort;
    const headerHeight = 44;
    const width = main.clientWidth;
    const mainHeight = main.clientHeight;
    const subHeight = showSub ? (subRef.current?.clientHeight ?? 0) : 0;
    const height = headerHeight + mainHeight + subHeight;
    const background = getComputedStyle(document.documentElement).getPropertyValue("--card").trim() || "#101014";
    const text = getComputedStyle(document.body).color;
    const colors = paletteFor(palette);
    const title = `${tokenA ? tag(tokenA.symbol) : ""} / ${tokenB ? tag(tokenB.symbol) : ""}`;
    const nextPaint = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    try {
      const { canSaveMp4, saveMp4, saveGif, paintFrame, downloadClip, loadClipImage, makeWatermark } = await import("@/lib/replay-export");
      // The TrenchView mark sits behind the candles in the saved clip, in both modes.
      const mark = brandLogoMark();
      const brandImage = await loadClipImage(mark.src);
      const watermark = brandImage ? makeWatermark(brandImage, mark.width, mark.height) : null;
      let format = kind;
      if (kind === "mp4" && !(await canSaveMp4({ width, height, plan: clipPlan(all.length - start, "mp4") }))) {
        format = "gif";
        toast.info("This browser can't make MP4 video, so the replay is being saved as a GIF instead.");
      }
      const plan = clipPlan(all.length - start, format);
      setClipSaving({ kind: format, progress: 0 });
      const paint: FramePainter = async (frame, ctx, outWidth, outHeight) => {
        const candle = all[start + (plan.offsets[frame] ?? 0)];
        if (candle) flushSync(() => setReplayTime(candle.time));
        // Two frames: one for the chart to take the new candles, one for the drawing layer.
        await nextPaint();
        await nextPaint();
        const info = clipInfoRef.current;
        const overlay = canvasRef.current;
        const size = sizeRef.current;
        const layers: { image: CanvasImageSource; x: number; y: number; width: number; height: number }[] = [
          { image: chart.takeScreenshot(), x: 0, y: 0, width, height: mainHeight },
        ];
        if (overlay && size.w && size.h) layers.push({ image: overlay, x: 0, y: 0, width: size.w, height: size.h });
        if (subHeight && subChartRef.current) layers.push({ image: subChartRef.current.takeScreenshot(), x: 0, y: mainHeight, width, height: subHeight });
        const offsets = pnlOffsets();
        paintFrame(ctx, outWidth, outHeight, {
          width, height, headerHeight, background, text, title,
          detail: `${tfLabel} · ${info.date}`,
          brand: "trenchview.app",
          watermark: watermark ? { image: watermark, width: watermark.width, height: watermark.height } : null,
          layers,
          pnl: info.pnlShown && info.pnl != null
            ? { text: pnlText(info.pnl), color: info.pnl >= 0 ? colors.up : colors.down, right: offsets.right, bottom: subHeight + (chart.timeScale().height() || 28) + 8 }
            : null,
        });
      };
      const blob = await (format === "mp4" ? saveMp4 : saveGif)({
        width, height, plan, paint, signal: abort.signal,
        onProgress: (progress) => setClipSaving({ kind: format, progress }),
      });
      downloadClip(blob, `trenchview-${tokenA?.symbol ?? "a"}-${tokenB?.symbol ?? "b"}-${tf}-replay.${format}`.toLowerCase());
      toast.success(`Replay saved as ${format === "mp4" ? "a video" : "a GIF"} (${(blob.size / 1048576).toFixed(1)} MB), ready for X.`);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) toast.error(e instanceof Error ? e.message : "Couldn't save this replay.");
    } finally {
      clipAbortRef.current = null;
      setClipSaving(null);
      setReplayTime(first.time);
    }
  };


  /* ---------- drawing overlay ---------- */
  const sizeRef = useRef({ w: 0, h: 0, dpr: 0 });
  const rafRef = useRef(0);
  const redrawNow = useCallback(() => {
    rafRef.current = 0;
    const canvas = canvasRef.current;
    const host = mainRef.current;
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!canvas || !host || !chart || !series) return;

    // Only touch the canvas buffer when the pane actually changes size —
    // resetting width/height every frame wipes the GPU buffer and stutters.
    const dpr = window.devicePixelRatio || 1;
    const w = host.clientWidth;
    const h = host.clientHeight;
    const sz = sizeRef.current;
    if (sz.w !== w || sz.h !== h || sz.dpr !== dpr) {
      canvas.width = Math.max(1, w * dpr);
      canvas.height = Math.max(1, h * dpr);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      sizeRef.current = { w, h, dpr };
    }
    const rect = { width: w, height: h };
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    // Faded supertrend background between the trend line and the candle bodies.
    const stf = stFillRef.current;
    if (stf && stf.points.length > 1) {
      const ts = chart.timeScale();
      ctx.save();
      ctx.globalAlpha = 0.12;
      let seg: { x: number; a: number; b: number }[] = [];
      let segUp = stf.points[0]!.up;
      const flush = () => {
        if (seg.length > 1) {
          ctx.fillStyle = segUp ? stf.up : stf.down;
          ctx.beginPath();
          seg.forEach((q, j) => (j ? ctx.lineTo(q.x, q.a) : ctx.moveTo(q.x, q.a)));
          for (let j = seg.length - 1; j >= 0; j--) ctx.lineTo(seg[j]!.x, seg[j]!.b);
          ctx.closePath();
          ctx.globalAlpha = 0.12;
          ctx.fill();
          // The trend line itself, only for this leg, so it is cut at each flip.
          ctx.globalAlpha = 1;
          ctx.strokeStyle = segUp ? stf.up : stf.down;
          ctx.lineWidth = 2;
          ctx.beginPath();
          seg.forEach((q, j) => (j ? ctx.lineTo(q.x, q.a) : ctx.moveTo(q.x, q.a)));
          ctx.stroke();
        }
        seg = [];
      };
      for (const q of stf.points) {
        const x = ts.timeToCoordinate(q.time as any);
        const a = series.priceToCoordinate(q.st);
        const b = series.priceToCoordinate(q.mid);
        if (q.up !== segUp) {
          flush();
          segUp = q.up;
        }
        if (x == null || a == null || b == null) continue;
        seg.push({ x, a, b });
      }
      flush();
      ctx.restore();
    }

    const p = paletteFor(palette);
    const coord = (pt: Point) => toPx(pt);
    // Each trade's trailing stop as a stepped line, only over that trade's lifetime.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w - chart.priceScale("right").width(), h);
    ctx.clip();
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    const timeScale = chart.timeScale();
    const halfBar = Math.max(2, (timeScale.options().barSpacing ?? 6) / 2);
    for (const level of riskLevelsRef.current) {
      const xEnd = timeScale.logicalToCoordinate(level.end);
      if (xEnd == null) continue;
      ctx.strokeStyle = p.down;
      ctx.beginPath();
      let started = false;
      let lastY: number | null = null;
      for (const step of level.steps) {
        const x = timeScale.logicalToCoordinate(step.index);
        const y = series.priceToCoordinate(step.price);
        if (x == null || y == null) continue;
        if (!started) {
          ctx.moveTo(x - halfBar, y);
          started = true;
        } else {
          ctx.lineTo(x - halfBar, lastY ?? y);
          ctx.lineTo(x - halfBar, y);
        }
        lastY = y;
      }
      if (!started || lastY == null) continue;
      ctx.lineTo(xEnd + halfBar, lastY);
      ctx.stroke();
    }
    ctx.restore();
    const dot = (c: { x: number; y: number }, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 3.5, 0, 7);
      ctx.fill();
    };
    const handle = (c: { x: number; y: number }) => {
      ctx.fillStyle = themeColors(dark).card;
      ctx.strokeStyle = p.line;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 5.5, 0, 7);
      ctx.fill();
      ctx.stroke();
    };

    const list = draftRef.current ? [...drawingsRef.current, draftRef.current] : drawingsRef.current;
    for (const d of list) {
      if (editing && d.id === editing.id) continue;
      const a = coord(d.p1);
      if (!a) continue;
      const b = d.p2 ? coord(d.p2) : null;
      const sel = d.id === selectedRef.current;

      if (d.type === "trend" && b) {
        ctx.strokeStyle = p.line;
        ctx.lineWidth = sel ? 3 : 2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        if (!sel) {
          dot(a, p.line);
          dot(b, p.line);
        }
      } else if (d.type === "hline") {
        ctx.strokeStyle = p.line2;
        ctx.lineWidth = sel ? 2.5 : 1.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(0, a.y);
        ctx.lineTo(rect.width, a.y);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (d.type === "rect" && b) {
        ctx.strokeStyle = p.line;
        ctx.fillStyle = p.line + "22";
        ctx.lineWidth = sel ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
        ctx.fill();
        ctx.stroke();
      } else if (d.type === "ruler" && b) {
        const pct = ((d.p2!.price - d.p1.price) / d.p1.price) * 100;
        const col = pct >= 0 ? p.up : p.down;
        ctx.fillStyle = col + "22";
        ctx.strokeStyle = col;
        ctx.lineWidth = sel ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
        ctx.fill();
        ctx.stroke();
        const mins = Math.round(Math.abs(d.p2!.time - d.p1.time) / 60);
        const dur = mins < 60 ? mins + "m" : mins < 1440 ? (mins / 60).toFixed(1) + "h" : (mins / 1440).toFixed(1) + "d";
        const label = `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%  •  ${dur}`;
        ctx.font = "600 12px 'IBM Plex Mono', monospace";
        const lw = ctx.measureText(label).width + 14;
        const bx = (a.x + b.x) / 2 - lw / 2;
        const by = Math.min(a.y, b.y) - 26;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(bx, by, lw, 20, 6);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.fillText(label, bx + 7, by + 14);
      } else if (d.type === "text") {
        ctx.font = TEXT_FONT;
        const tw = ctx.measureText(d.content).width + 12;
        ctx.fillStyle = themeColors(dark).card;
        ctx.strokeStyle = p.line;
        ctx.lineWidth = sel ? 2 : 1;
        ctx.beginPath();
        ctx.roundRect(a.x - tw / 2, a.y - 11, tw, 22, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = themeColors(dark).text;
        ctx.fillText(d.content, a.x - tw / 2 + 6, a.y + 4);
      } else if (d.type === "emoji") {
        ctx.font = "26px serif";
        ctx.fillText(d.content, a.x - 13, a.y + 9);
        if (sel) {
          ctx.strokeStyle = p.line;
          ctx.lineWidth = 1.5;
          ctx.setLineDash([3, 3]);
          ctx.strokeRect(a.x - 17, a.y - 19, 34, 34);
          ctx.setLineDash([]);
        }
      }
      if (sel) {
        if (d.type === "hline") handle({ x: rect.width - 24, y: a.y });
        else if (b) {
          handle(a);
          handle(b);
        }
      }
    }

    const pending = pendingRef.current;
    const hover = hoverRef.current;
    if (pending && hover && !draftRef.current) {
      const a = coord(pending);
      if (a) {
        ctx.strokeStyle = p.line;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(hover.x, hover.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [palette, dark, editing]);

  /** Coalesce redraws into one per animation frame (60fps max). */
  const redraw = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => redrawNow());
  }, [redrawNow]);

  useEffect(() => {
    redraw();
  }, [redraw, drawings, showSub, selectedId, riskLevels]);

  useEffect(() => {
    const onResize = () => redraw();
    window.addEventListener("resize", onResize);
    // The page is locked to the screen, so panels opening below resize the pane without a window resize.
    const pane = mainRef.current;
    const observer = pane && typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    if (pane && observer) observer.observe(pane);
    return () => {
      window.removeEventListener("resize", onResize);
      observer?.disconnect();
    };
  }, [redraw]);

  /* ---------- drawing persistence (per pair, this browser) ---------- */
  const pairKey = tokenA && tokenB ? `tv-drawings:${tokenA.id}:${tokenB.id}` : null;
  const loadedKeyRef = useRef<string | null>(null);
  useEffect(() => {
    loadedKeyRef.current = null;
    setSelectedId(null);
    pendingRef.current = null;
    if (!pairKey) return setDrawings([]);
    let saved: Drawing[] = [];
    try {
      const raw = JSON.parse(localStorage.getItem(pairKey) || "[]");
      if (Array.isArray(raw)) saved = raw.filter((d) => d && d.p1).map((d) => ({ ...d, id: d.id || newId() }));
    } catch {
      /* ignore corrupt storage */
    }
    setDrawings(saved);
    loadedKeyRef.current = pairKey;
  }, [pairKey]);
  useEffect(() => {
    if (!pairKey || loadedKeyRef.current !== pairKey) return;
    try {
      if (drawings.length) localStorage.setItem(pairKey, JSON.stringify(drawings));
      else localStorage.removeItem(pairKey);
    } catch {
      /* storage full */
    }
  }, [drawings, pairKey]);

  const dataAt = (x: number, y: number): Point | null => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series) return null;
    const time = chart.timeScale().coordinateToTime(x);
    const price = series.coordinateToPrice(y);
    return time != null && price != null ? { time: Number(time), price: Number(price) } : null;
  };

  function toPx(pt: Point) {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series) return null;
    const x = chart.timeScale().timeToCoordinate(pt.time as any);
    const y = series.priceToCoordinate(pt.price);
    return x == null || y == null ? null : { x, y };
  }

  /** Find the drawing (and which part of it) under a pixel, topmost first. */
  const hitTest = (x: number, y: number): { id: string; part: "p1" | "p2" | "body" } | null => {
    const near = (a: { x: number; y: number }, r = 8) => Math.hypot(a.x - x, a.y - y) <= r;
    const list = drawingsRef.current;
    const w = sizeRef.current.w;
    // Handles of the selected drawing win.
    const sel = list.find((d) => d.id === selectedRef.current);
    if (sel) {
      const a = toPx(sel.p1);
      const b = sel.p2 ? toPx(sel.p2) : null;
      if (sel.type === "hline" && a && near({ x: w - 24, y: a.y })) return { id: sel.id, part: "body" };
      if (a && b && near(a)) return { id: sel.id, part: "p1" };
      if (b && near(b)) return { id: sel.id, part: "p2" };
    }
    for (let i = list.length - 1; i >= 0; i--) {
      const d = list[i]!;
      const a = toPx(d.p1);
      if (!a) continue;
      const b = d.p2 ? toPx(d.p2) : null;
      if (d.type === "hline") {
        if (Math.abs(y - a.y) <= 6) return { id: d.id, part: "body" };
      } else if (d.type === "trend" && b) {
        if (distToSeg(x, y, a, b) <= 6) return { id: d.id, part: "body" };
      } else if ((d.type === "rect" || d.type === "ruler") && b) {
        const l = Math.min(a.x, b.x) - 5, r = Math.max(a.x, b.x) + 5;
        const t = Math.min(a.y, b.y) - (d.type === "ruler" ? 28 : 5), btm = Math.max(a.y, b.y) + 5;
        if (x >= l && x <= r && y >= t && y <= btm) return { id: d.id, part: "body" };
      } else if (d.type === "text") {
        const ctx = canvasRef.current?.getContext("2d");
        let tw = d.content.length * 8 + 12;
        if (ctx) {
          ctx.font = TEXT_FONT;
          tw = ctx.measureText(d.content).width + 12;
        }
        if (Math.abs(x - a.x) <= tw / 2 + 3 && Math.abs(y - a.y) <= 14) return { id: d.id, part: "body" };
      } else if (d.type === "emoji") {
        if (Math.abs(x - a.x) <= 18 && Math.abs(y - a.y + 2) <= 18) return { id: d.id, part: "body" };
      }
    }
    return null;
  };

  const dragRef = useRef<
    | null
    | { kind: "create"; x0: number; y0: number; moved: boolean }
    | { kind: "edit"; id: string; part: "p1" | "p2" | "body"; start: Point; orig: Drawing }
  >(null);

  const lockChart = (lock: boolean) => {
    const o = { handleScroll: !lock, handleScale: !lock };
    chartRef.current?.applyOptions(o);
  };

  const localXY = (e: { clientX: number; clientY: number }) => {
    const r = mainRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const openTextEditor = (d: { id: string; type: "text" | "emoji"; p1: Point; content: string }, isNew: boolean) => {
    const px = toPx(d.p1);
    if (!px) return;
    setEditing({ id: d.id, type: d.type, p1: d.p1, value: d.content, x: px.x, y: px.y, isNew });
  };

  const commitEdit = () => {
    const ed = editing;
    if (!ed) return;
    setEditing(null);
    const value = ed.value.trim();
    setDrawings((list) => {
      if (!value) return list.filter((d) => d.id !== ed.id);
      if (ed.isNew) return [...list, { id: ed.id, type: ed.type, p1: ed.p1, content: value }];
      return list.map((d) => (d.id === ed.id && (d.type === "text" || d.type === "emoji") ? { ...d, content: value } : d));
    });
    setSelectedId(value ? ed.id : null);
  };

  const onAreaPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!mainRef.current || e.button !== 0 || editing) return;
    const t = e.target as HTMLElement;
    if (t.closest("[data-chart-ui]")) return;
    const { x, y } = localXY(e);
    if (x < 0 || y < 0 || x > sizeRef.current.w || y > sizeRef.current.h) return;

    if (tool === "cursor") {
      const hit = hitTest(x, y);
      if (!hit) {
        if (selectedRef.current) setSelectedId(null);
        return;
      }
      const orig = drawingsRef.current.find((d) => d.id === hit.id);
      const start = dataAt(x, y);
      if (!orig || !start) return;
      e.preventDefault();
      e.stopPropagation();
      blockMouseRef.current = true;
      setSelectedId(hit.id);
      selectedRef.current = hit.id;
      dragRef.current = { kind: "edit", id: hit.id, part: hit.part, start, orig };
      lockChart(true);
      redraw();
      return;
    }

    const pt = dataAt(x, y);
    if (!pt) return;
    e.preventDefault();
    if (tool === "hline") {
      const id = newId();
      setDrawings((d) => [...d, { id, type: "hline", p1: pt }]);
      setSelectedId(id);
      return;
    }
    if (tool === "text" || tool === "emoji") {
      openTextEditor({ id: newId(), type: tool, p1: pt, content: tool === "emoji" ? "🚀" : "" }, true);
      return;
    }
    // Two-click mode already armed: this click finishes the shape.
    if (pendingRef.current) {
      const p1 = pendingRef.current;
      pendingRef.current = null;
      hoverRef.current = null;
      const id = newId();
      setDrawings((d) => [...d, { id, type: tool as "trend" | "ruler" | "rect", p1, p2: pt }]);
      setSelectedId(id);
      return;
    }
    pendingRef.current = pt;
    draftRef.current = { id: "draft", type: tool as "trend" | "ruler" | "rect", p1: pt, p2: pt };
    dragRef.current = { kind: "create", x0: x, y0: y, moved: false };
  };

  // Global move/up so drags keep tracking outside the pane.
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const dr = dragRef.current;
      if (!mainRef.current) return;
      const { x, y } = localXY(e);
      if (!dr) {
        if (pendingRef.current) {
          hoverRef.current = { x, y };
          redraw();
        }
        return;
      }
      const pt = dataAt(x, y);
      if (dr.kind === "create") {
        if (Math.hypot(x - dr.x0, y - dr.y0) > 4) dr.moved = true;
        if (pt && draftRef.current) draftRef.current = { ...draftRef.current, p2: pt } as Drawing;
        redraw();
        return;
      }
      if (!pt) return;
      const o = dr.orig;
      const dt = pt.time - dr.start.time;
      const dp = pt.price - dr.start.price;
      let next: Drawing;
      if (dr.part === "p1") next = { ...o, p1: pt } as Drawing;
      else if (dr.part === "p2") next = { ...o, p2: pt } as Drawing;
      else
        next = {
          ...o,
          p1: { time: o.p1.time + dt, price: o.p1.price + dp },
          ...(o.p2 ? { p2: { time: o.p2.time + dt, price: o.p2.price + dp } } : {}),
        } as Drawing;
      // Mutate the ref for 60fps feedback; commit to state on release.
      drawingsRef.current = drawingsRef.current.map((d) => (d.id === dr.id ? next : d));
      redraw();
    };
    const up = () => {
      const dr = dragRef.current;
      if (!dr) return;
      dragRef.current = null;
      if (dr.kind === "create") {
        const draft = draftRef.current;
        draftRef.current = null;
        if (dr.moved && draft && draft.p2) {
          pendingRef.current = null;
          hoverRef.current = null;
          const id = newId();
          setDrawings((d) => [...d, { ...draft, id } as Drawing]);
          setSelectedId(id);
        }
        // Not moved: stay armed for a second click (two-click placement).
        redraw();
        return;
      }
      lockChart(false);
      setTimeout(() => (blockMouseRef.current = false), 0);
      setDrawings([...drawingsRef.current]);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [redraw]);

  const onAreaHover = (e: React.PointerEvent<HTMLDivElement>) => {
    if (tool !== "cursor" || dragRef.current || !mainRef.current) return;
    const { x, y } = localXY(e);
    const hit = hitTest(x, y);
    const c = hit ? (hit.part === "body" ? "move" : "grab") : "";
    if (mainRef.current.style.cursor !== c) mainRef.current.style.cursor = c;
  };

  const onAreaDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (tool !== "cursor" || !mainRef.current) return;
    const { x, y } = localXY(e);
    const hit = hitTest(x, y);
    const d = hit && drawingsRef.current.find((q) => q.id === hit.id);
    if (d && (d.type === "text" || d.type === "emoji")) openTextEditor(d, false);
  };

  const deleteSelected = useCallback(() => {
    const id = selectedRef.current;
    if (!id) return;
    setDrawings((d) => d.filter((q) => q.id !== id));
    setSelectedId(null);
  }, []);

  const duplicateSelected = () => {
    const d = drawingsRef.current.find((q) => q.id === selectedRef.current);
    if (!d) return;
    const shift = (pt: Point) => ({ time: pt.time, price: pt.price * 1.02 });
    const id = newId();
    setDrawings((list) => [...list, { ...d, id, p1: shift(d.p1), ...(d.p2 ? { p2: shift(d.p2) } : {}) } as Drawing]);
    setSelectedId(id);
  };

  // Keyboard: Delete/Backspace removes the selection, Escape exits tools.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if ((e.key === "Delete" || e.key === "Backspace") && selectedRef.current) {
        e.preventDefault();
        deleteSelected();
      } else if (e.key === "Escape") {
        pendingRef.current = null;
        draftRef.current = null;
        hoverRef.current = null;
        setTool("cursor");
        setSelectedId(null);
        redraw();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [deleteSelected, redraw]);

  const selectedDrawing = drawings.find((d) => d.id === selectedId) ?? null;
  const selectedPx = (() => {
    if (!selectedDrawing || !ready) return null;
    const a = toPx(selectedDrawing.p1);
    if (!a) return null;
    const b = selectedDrawing.p2 ? toPx(selectedDrawing.p2) : null;
    const top = Math.min(a.y, b?.y ?? a.y);
    const x = selectedDrawing.type === "hline" ? sizeRef.current.w / 2 : b ? (a.x + b.x) / 2 : a.x;
    return { x, y: top };
  })();

  /* ---------- header stats ---------- */
  const last = candles[candles.length - 1];
  const prev = candles.length >= 2 ? candles[candles.length - 2] : candles[0];
  const pct = last && prev ? ((last.close - prev.close) / prev.close) * 100 : null;

  const tfLabel = TIMEFRAMES.find((t) => t.k === tf)?.label ?? tf;
  const headline = tokenA && tokenB && pct != null ? (
    <>
      <span className="text-primary">{tag(tokenA.symbol)}</span> is{" "}
      <span className={pct >= 0 ? "text-up" : "text-down"}>
        {pct >= 0 ? "up" : "down"} {Math.abs(pct).toFixed(2)}%
      </span>{" "}
      vs <span className="text-primary">{tag(tokenB.symbol)}</span> over{" "}
      <span className="text-muted-foreground">{TIMEFRAMES.find((t) => t.k === tf)?.label ?? tf}</span>
    </>
  ) : (
    <span className="text-muted-foreground">{lpMode ? "Select two pools to compare…" : "Select two tokens to compare…"}</span>
  );

  const saved = tokenA && tokenB
    ? watch.find((w) => w.token_a === tokenA.id && w.token_b === tokenB.id)
    : undefined;
  const toggleStar = async () => {
    if (!tokenA || !tokenB) return;
    if (!member) { setDockOpen(true); return; }
    try {
      if (saved) {
        await removeWatch({ data: { id: saved.id } });
      } else {
        if (watch.length >= 50) {
          toast.error("Watchlist limit reached (50 pairs). Remove a pair to add a new one.");
          return;
        }
        await addWatch({ data: { token_a: tokenA.id, token_b: tokenB.id, symbol_a: tokenA.symbol, symbol_b: tokenB.symbol } });
        toast.success(`${tokenA.symbol} / ${tokenB.symbol} saved to your watchlist`);
      }
      loadWatch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't update watchlist");
    }
  };
  const pickWatch = (w: WatchItem) => {
    const find = (id: string, sym: string, delisted: boolean): Token =>
      ({ ...(universe.find((t) => t.id === id) ?? { id, symbol: sym, name: sym, image: "", chg: null, remote: true }), delisted });
    setAssetKind("tokens");
    setTokenA(find(w.token_a, w.symbol_a, w.delisted_a === true));
    setTokenB(find(w.token_b, w.symbol_b, w.delisted_b === true));
  };

  const refreshSnapshot = async () => {
    if (!snapshotRef.current || !candles.length || status !== "idle") { toast.error("Wait for the chart to finish loading."); return; }
    const wasOpen = dockOpen;
    setCapturing(true);
    setExpandCalls(true);
    setDockOpen(false);
    try {
      await new Promise(resolve => setTimeout(resolve, 300));
      window.dispatchEvent(new Event("resize"));
      await new Promise(resolve => setTimeout(resolve, 200));
      setSnapshot(await captureChart(snapshotRef.current));
    } catch { toast.error("Couldn't capture the chart image. Try refreshing the image."); }
    finally { setExpandCalls(false); setDockOpen(wasOpen); setCapturing(false); }
  };
  const shareCall = () => { setShareTab("post"); setShareOpen(true); setSnapshot(null); void refreshSnapshot(); };
  const locateCall = (call: ChartCall) => {
    if (!member && ![call.token_a, call.token_b].every(id => gainers.slice(0, 3).some(t => t.id === id))) {
      toast.info("Membership is required to open this pair."); return;
    }
    setSelectedCall(call);
    setFocusedCall(call.id);
    setPendingCall(call);
    const ageDays = (Date.now() - Date.parse(call.posted_at)) / 86400000;
    const currentFrame = TIMEFRAMES.find(t => t.k === tf);
    if (currentFrame && typeof currentFrame.days === "number" && ageDays >= currentFrame.days) {
      const wider = TIMEFRAMES.find(t => typeof t.days === "number" && t.days > ageDays);
      if (wider) setTf(wider.k);
    }
    if (call.token_a !== tokenA?.id || call.token_b !== tokenB?.id) {
      void navigate({ to: "/app", search: { a: call.token_a, b: call.token_b } });
    }
    snapshotRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  useEffect(() => {
    if (!pendingCall || !ready || status !== "idle" || loadedChart !== JSON.stringify([pendingCall.token_a, pendingCall.token_b, tf]) || tokenA?.id !== pendingCall.token_a || tokenB?.id !== pendingCall.token_b || !allCandles.length) return undefined;
    const bucket = TIMEFRAMES.find(t => t.k === tf)?.bucket ?? 86400;
    const time = candleTimeForPost(Date.parse(pendingCall.posted_at) / 1000, bucket);
    if (allCandles.some(c => c.time === time)) {
      const frame = requestAnimationFrame(() => {
        chartRef.current?.timeScale().setVisibleRange({ from: time - bucket * 12, to: time + bucket * 12 });
        setPendingCall(null);
      });
      return () => cancelAnimationFrame(frame);
    }
    toast.info("This post is outside the available price history.");
    setPendingCall(null);
    return undefined;
  }, [pendingCall, ready, status, loadedChart, tokenA?.id, tokenB?.id, allCandles, tf]);

  const indicatorList = (
    <>
            <div className="flex items-center justify-between border-b border-border px-3 py-2 text-xs text-muted-foreground">
              Stack as many as you like
              <button onClick={() => setActive([])} className="font-semibold hover:text-foreground">
                Clear
              </button>
            </div>
            <div className="overflow-y-auto p-1.5">
              {INDICATORS.map((it) => (
                <Button
                  key={it.k}
                  variant="ghost"
                  aria-pressed={active.includes(it.k)}
                  onClick={() =>
                    setActive((a) =>
                      a.includes(it.k) ? a.filter((x) => x !== it.k) : [...a, it.k],
                    )
                  }
                  className="flex w-full justify-start gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors hover:bg-panel"
                >
                  {it.label}
                  <span className="ml-auto text-[10px] uppercase text-muted-foreground">
                    {it.pane === "sub" ? "pane" : "overlay"}
                  </span>
                  {active.includes(it.k) ? <Check className="h-4 w-4 text-primary" /> : null}
                </Button>
              ))}
            </div>
          </>
  );
  return (
    <div className="flex h-dvh flex-col gap-3 overflow-clip p-3 max-sm:gap-2 sm:p-4">
      <header className="flex flex-wrap items-center justify-between gap-2 px-1 sm:gap-3 sm:px-2">
        <div className="flex items-center gap-2 self-stretch">
          <a href="/" className="shrink-0" aria-label="TrenchView home">
            <BrandLogo imageClassName="h-7 w-auto max-w-[217px] object-contain" />
          </a>
        </div>
        <p className="order-last basis-full text-sm font-semibold max-sm:hidden md:hidden">
          {headline}
        </p>
        <div className="flex items-center gap-2">
          <TyranoToggle active={tyranoMode} onToggle={() => { if (!tyranoMode) setLaserBurst(n => n + 1); setTyranoMode(value => !value); }} />
          {user ? <span className="max-sm:hidden"><McpConnectButton member={member} /></span> : null}
          <AccountButton member={member} dark={dark} onToggleDark={() => setDark((d) => !d)} onCyclePalette={() => setPalette((cur) => PALETTES[(PALETTES.findIndex((p) => p.k === cur) + 1) % PALETTES.length]?.k ?? "classic")} />
        </div>
      </header>

      <div ref={snapshotRef} className="panel-frame relative flex min-h-[220px] flex-1 flex-col overflow-hidden">
        <div className="px-3 pb-1 pt-2 sm:hidden">
          <div className="flex items-center gap-1.5 text-[15px] font-bold">
            <span className="flex min-w-0 items-center gap-1.5">
              {tokenA?.image ? <img src={tokenA.image} alt="" data-snapshot-exclude="true" className="h-[18px] w-[18px] shrink-0 rounded-full" /> : null}
              <span className="truncate">{tokenA ? tag(tokenA.symbol) : lpMode ? "LP A" : "$Token A"}</span><MarketSourceIcon source={priceSources.a} />
              <span className="font-normal text-muted-foreground">{lpMode ? "vs" : "/"}</span>
              {tokenB?.image ? <img src={tokenB.image} alt="" data-snapshot-exclude="true" className="h-[18px] w-[18px] shrink-0 rounded-full" /> : null}
              <span className="truncate">{tokenB ? tag(tokenB.symbol) : lpMode ? "LP B" : "$Token B"}</span><MarketSourceIcon source={priceSources.b} />
            </span>
            <button
              hidden={lpMode}
              onClick={toggleStar}
              title={saved ? "Remove from watchlist" : "Save to watchlist"}
              aria-label={saved ? "Remove from watchlist" : "Save to watchlist"}
              className="shrink-0 text-muted-foreground transition-colors hover:text-primary"
            >
              <Star className={`h-4 w-4 ${saved ? "fill-primary text-primary" : ""}`} />
            </button>
            <button onClick={() => setSheet("tf")} title="Timeframe" aria-label={`Timeframe ${tfLabel}`} className="ml-auto shrink-0 rounded-md border border-border px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
              {tfLabel}
            </button>
          </div>
          <div className="mt-0.5 flex items-baseline gap-2.5">
            <span className="font-mono text-[26px] font-semibold leading-tight">{last ? last.close.toPrecision(5) : "—"}</span>
            {pct != null && tokenB ? (
              <span className={`min-w-0 truncate font-mono text-xs ${pct >= 0 ? "text-up" : "text-down"}`}>
                {pct >= 0 ? "▲" : "▼"} {Math.abs(pct).toFixed(2)}% vs {tag(tokenB.symbol)}
              </span>
            ) : null}
            {lpMode ? <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">Pool price ratio</span> : null}
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 px-5 pb-1.5 pt-3.5 max-sm:hidden">
          <div className="flex min-w-0 items-center gap-2 text-lg font-bold max-sm:gap-1.5 max-sm:text-sm">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate">{tokenA ? tag(tokenA.symbol) : lpMode ? "LP A" : "$Token A"}</span><MarketSourceIcon source={priceSources.a} /> <span className="text-muted-foreground">{lpMode ? "vs" : "/"}</span>
              <span className="truncate">{tokenB ? tag(tokenB.symbol) : lpMode ? "LP B" : "$Token B"}</span><MarketSourceIcon source={priceSources.b} />
            </span>
            <button
              hidden={lpMode}
              onClick={toggleStar}
              title={saved ? "Remove from watchlist" : "Save to watchlist"}
              aria-label={saved ? "Remove from watchlist" : "Save to watchlist"}
              className="shrink-0 text-muted-foreground transition-colors hover:text-primary"
            >
              <Star className={`h-[18px] w-[18px] max-sm:h-4 max-sm:w-4 ${saved ? "fill-primary text-primary" : ""}`} />
            </button>
        <p className="ml-3 hidden text-sm font-semibold md:block">
          {headline}
        </p>
          </div>
          <div className="flex shrink-0 items-center justify-end gap-2 text-xs text-muted-foreground max-sm:text-[10px]"><span className="whitespace-nowrap">{last ? `${last.close.toPrecision(5)} · ` : ""}{lpMode ? "Pool price ratio · " : ""}TrenchView · {TIMEFRAMES.find(t => t.k === tf)?.label}</span><Button variant="outline" size="sm" className={lpMode ? "hidden" : "max-sm:hidden"} data-snapshot-exclude="true" onClick={shareCall} disabled={status !== "idle" || !candles.length}><XIcon className="h-4 w-4 shrink-0" /> Post Your Call</Button><Button variant="outline" size="sm" className={lpMode ? "hidden" : "max-sm:hidden"} data-snapshot-exclude="true" title="Add an existing post" onClick={() => { setShareTab("existing"); setShareOpen(true); }} disabled={!tokenA || !tokenB}><XIcon className="h-4 w-4 shrink-0" /> Pin to Chart</Button></div>
        </div>

        {lpMode ? <LpStatsStrip a={lpA} b={lpB} stats={lpStats} /> : null}
        {relinks.map(relink => (
          <div key={relink.id} role="status" data-snapshot-exclude="true" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-5 py-1.5 text-xs max-sm:px-3">
            <span className="min-w-0 flex-1 basis-52">
              <strong className="text-down">Listing removed · {relink.symbol}</strong>{" — "}
              {relink.replacement
                ? `CoinGecko replaced this listing. The same asset is now listed as ${relink.replacement.name === relink.replacement.symbol ? relink.replacement.symbol : `${relink.replacement.name} (${relink.replacement.symbol})`}; its prices matched on ${relink.matchedDays} days.`
                : "CoinGecko no longer lists it and no replacement could be verified. Pick the asset again from the token list."}
            </span>
            {relink.replacement ? (
              <Button size="sm" disabled={relinking} onClick={() => applyRelink(relink)} className="h-7 shrink-0 px-2.5 text-xs">
                {relinking ? "Updating…" : "Update favorites"}
              </Button>
            ) : null}
          </div>
        ))}
        {delistedSymbols ? <div role="status" className="border-b border-border px-5 py-1.5 text-xs text-down max-sm:px-3">
          <strong>Delisted · {delistedSymbols}</strong> — no active market on Hyperliquid.{candles.length ? " Showing available historical data." : " Historical data is unavailable for this timeframe."}
        </div> : null}
        {anchorEnabled && status === "idle" && candles.length > 0 ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-5 py-1.5 text-xs max-sm:px-3" aria-label="USD Anchor status"
            title="50/50 USD basket, rebased to the first shared candle close. Green: ratio is higher and neither token has lost USD value since that close. Red: that condition is not met. Comparing the ratio with the basket line alone does not prove dollar profit. The baseline changes with the loaded timeframe, not zoom.">
            <span className="font-semibold text-primary">USD Anchor</span>
            {anchorLast ? <>
              <span className={anchorLast.state === "Both gaining USD" ? "text-up" : anchorLast.state === "Both losing USD" ? "text-down" : "text-muted-foreground"}>{anchorLast.state}</span>
              <span className="text-muted-foreground">50/50 USD <span className={anchorLast.basketReturn >= 0 ? "text-up" : "text-down"}>{anchorLast.basketReturn >= 0 ? "+" : ""}{anchorLast.basketReturn.toFixed(2)}%</span></span>
              <span className="text-muted-foreground">{tag(tokenA?.symbol ?? "A")} {anchorLast.aReturn >= 0 ? "+" : ""}{anchorLast.aReturn.toFixed(2)}% · {tag(tokenB?.symbol ?? "B")} {anchorLast.bReturn >= 0 ? "+" : ""}{anchorLast.bReturn.toFixed(2)}%</span>
              <span className="text-muted-foreground">Since {new Date((candles[0]?.usdTime ?? candles[0]?.time ?? 0) * 1000).toISOString().slice(0, 16).replace("T", " ")} UTC</span>
            </> : <span className="text-muted-foreground">Aligned USD history unavailable</span>}
          </div>
        ) : null}
        <div className="relative flex min-h-0 flex-1 max-sm:flex-col">
          <div data-snapshot-exclude="true" className="flex w-[52px] shrink-0 flex-col items-center gap-1 border-r border-border bg-panel py-2.5 max-sm:hidden">
            {TOOLS.map(({ k, label, Icon }) => (
              <button
                key={k}
                title={label}
                onClick={() => {
                  pendingRef.current = null;
                  draftRef.current = null;
                  setSelectedId(null);
                  setTool(k);
                  redraw();
                }}
                className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                  tool === k
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-transparent text-muted-foreground hover:bg-card hover:text-foreground"
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
              </button>
            ))}
            <div className="my-1.5 h-px w-6 bg-border" />
            <button
              title="Undo last drawing"
              onClick={() => { setDrawings((d) => d.slice(0, -1)); setSelectedId(null); }}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
            >
              <Undo2 className="h-[18px] w-[18px]" />
            </button>
            <button
              title="Clear drawings"
              onClick={() => { setDrawings([]); setSelectedId(null); }}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
            >
              <Eraser className="h-[18px] w-[18px]" />
            </button>
            <button
              title="Fit chart"
              onClick={() => chartRef.current?.timeScale().fitContent()}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
            >
              <Maximize2 className="h-[18px] w-[18px]" />
            </button>
          </div>

          <div className="relative flex min-h-0 min-w-0 flex-1 flex-col" onPointerDownCapture={onAreaPointerDown} onPointerMove={onAreaHover} onDoubleClick={onAreaDoubleClick} onMouseDownCapture={(e) => { if (blockMouseRef.current) e.stopPropagation(); }} onTouchStartCapture={(e) => { if (blockMouseRef.current) e.stopPropagation(); }}>
            <div className="pointer-events-none absolute inset-0 z-[1] flex min-h-0 items-center justify-center overflow-hidden" aria-hidden="true">
              {tyranoMode ? (
                <TyranoWatermark burst={laserBurst} />
              ) : (
                <BrandLogo
                  alt=""
                  className="w-[min(62%,620px)] max-w-[calc(100%-48px)] opacity-33 grayscale"
                  imageClassName="h-auto w-full object-contain"
                />
              )}
            </div>
            <div ref={mainRef} className="relative z-[2] min-h-0 flex-1" />
            <ChartSwapCard key={`${tokenA?.id ?? ""}:${tokenB?.id ?? ""}`} tokenA={lpMode ? null : tokenA} tokenB={lpMode ? null : tokenB} priceScaleWidth={() => chartRef.current?.priceScale("right").width() ?? 80} />
            {backtestOpen && ready && status === "idle" && candles.length ? <BacktestPnlBadge value={pnl} offsets={pnlOffsets} pane={pnlPane} /> : null}
            {ready && status === "idle" ? <ChartCallPins chart={chartRef.current} series={seriesRef.current} candles={candles} calls={visibleCalls} bucket={TIMEFRAMES.find(t => t.k === tf)?.bucket ?? 86400} expandAll={expandCalls} focused={focusedCall} onFocus={setFocusedCall} /> : null}
            {trackingOn && ready && status === "idle" ? <TyranoOverlays chart={chartRef.current} candles={candles} bucket={tfBucket}
              a={tokenA ? { id: tokenA.id, symbol: tokenA.symbol } : null} b={tokenB ? { id: tokenB.id, symbol: tokenB.symbol } : null}
              holders={tracking.data?.holders ?? {}} news={news.data ?? []} onManage={() => { setDockTab("tracking"); setDockOpen(true); }} /> : null}
            <canvas
              ref={canvasRef}
              className={`absolute left-0 top-0 z-10 touch-none ${
                tool === "cursor" ? "pointer-events-none" : "cursor-crosshair"
              }`}
            />
            {selectedDrawing && selectedPx && !editing && tool === "cursor" ? (
              <div data-chart-ui data-snapshot-exclude="true"
                className="absolute z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-lg border border-border bg-panel p-0.5 shadow-lg"
                style={{ left: Math.max(70, Math.min(selectedPx.x, sizeRef.current.w - 70)), top: Math.max(4, selectedPx.y - 44) }}>
                {selectedDrawing.type === "text" || selectedDrawing.type === "emoji" ? (
                  <button title="Edit" onClick={() => openTextEditor(selectedDrawing as any, false)} className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-card hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
                ) : null}
                <button title="Duplicate" onClick={duplicateSelected} className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-card hover:text-foreground"><Copy className="h-3.5 w-3.5" /></button>
                <button title="Delete (Del)" onClick={deleteSelected} className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/15 hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            ) : null}
            {editing ? (
              <input data-chart-ui autoFocus value={editing.value}
                placeholder={editing.type === "emoji" ? "🚀" : "Label text"}
                onChange={(e) => setEditing({ ...editing, value: e.target.value })}
                onBlur={commitEdit}
                onKeyDown={(e) => { if (e.key === "Enter") commitEdit(); if (e.key === "Escape") { setEditing(null); } }}
                className="absolute z-30 h-7 w-40 -translate-x-1/2 -translate-y-1/2 rounded-md border border-primary bg-card px-2 text-[13px] font-semibold text-foreground shadow-lg outline-none"
                style={{ left: editing.x, top: editing.y }} />
            ) : null}
            <div
              ref={subRef}
              className="border-t border-border transition-all"
              style={{ height: showSub ? 160 : 0 }}
            />
            {status !== "idle" || !candles.length ? (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-card/70 px-6 text-center text-sm text-muted-foreground">
                {status === "loading"
                  ? <ChartLoadingOrb color={paletteFor(palette).up} dark={dark} label={`Loading ${tokenA?.symbol ?? ""} / ${tokenB?.symbol ?? ""} …`} />
                  : status === "empty"
                  ? delistedSymbols ? `${delistedSymbols} is delisted on Hyperliquid. No historical data is available for this timeframe.` : relinks.length ? `${relinks.map(r => r.symbol).join(" / ")} is no longer listed on CoinGecko, so this pair has no price feed.` : "Not enough price history for this timeframe — try a shorter one."
                  : status === "error"
                    ? lpMode ? "Couldn't load these pools right now. Wait a moment and retry." : "Couldn't load this pair from either market feed. Wait a moment and retry."
                    : lpMode ? "Pick two pools below to chart LP A against LP B." : "Pick two tokens below to load the ratio chart."}
              </div>
            ) : null}
          </div>
          <WatchlistDock
            open={dockOpen}
            onToggle={() => setDockOpen((o) => !o)}
            member={member}
            signedIn={!!user}
            items={watch}
            onPick={pickWatch}
            onRemove={async (id) => { await removeWatch({ data: { id } }).catch(() => {}); loadWatch(); }}
            tab={dockTab === "tracking" && !trackingOn ? "watchlist" : dockTab}
            onTabChange={setDockTab}
            {...(trackingOn ? { tracking: <TrackingPanel data={tracking.data} loading={tracking.isLoading} error={tracking.isError} signedIn={!!user}
              tokens={[tokenA, tokenB].flatMap((t) => (t ? [{ id: t.id, symbol: t.symbol }] : []))} onChanged={() => { void refreshTracking(); }} /> } : {})}
            community={<CommunityPanel a={tokenA?.id ?? ""} b={tokenB?.id ?? ""} userId={user?.id}
              calls={community.feedEntries} followed={community.followed} showCommunity={showCommunity} onShowCommunity={value => { setShowCommunity(value); setFocusedCall(null); setSelectedCall(null); }}
              current={status === "idle" ? last?.close : undefined} loading={community.feed.isLoading} error={community.feed.isError}
              more={community.feed.hasNextPage} loadingMore={community.feed.isFetchingNextPage} onMore={() => { void community.feed.fetchNextPage(); }}
              onRefresh={community.refresh} onFocus={locateCall} />}
          />
        </div>
        {replayOn ? (
          <ChartReplayBar count={allCandles.length} index={replayAt} dateLabel={candleDate(candles[candles.length - 1]?.time)}
            playing={replayPlaying} speed={replaySpeed} picking={replayPicking} saving={clipSaving}
            onPick={() => { setReplayPlaying(false); setReplayPicking((on) => !on); }}
            onStep={(by) => { setReplayPlaying(false); stepReplay(by); }}
            onSeek={(index) => { setReplayPlaying(false); seekReplay(index); }}
            onPlay={() => setReplayPlaying((on) => !on)} onSpeed={setReplaySpeed}
            onSave={(kind) => { void saveClip(kind); }} onCancelSave={() => clipAbortRef.current?.abort()} onExit={exitReplay} />
        ) : null}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2.5 px-2 max-sm:relative max-sm:z-40 max-sm:order-last max-sm:block max-sm:px-0">
        {sheet ? <button aria-label="Close menu" onClick={() => setSheet(null)} className="fixed inset-0 bg-background/50 sm:hidden" /> : null}
        <div className={`sm:contents ${sheet === "pair" ? "max-sm:flex" : "max-sm:hidden"} ${SHEET_BOX} max-sm:flex-col max-sm:gap-2`}>
        <p className="text-[13px] font-medium text-muted-foreground sm:hidden">{lpMode ? "Pools" : "Pair"}</p>
        {tyranoMode ? <AssetKindSwitch kind={assetKind} onChange={setAssetKind} /> : null}
        {lpMode ? <LpPicker label="LP A" pool={lpA} otherId={lpB?.id ?? null} pools={lpPools} loading={lpList.loading} error={lpList.error} member={member} onSelect={setLpA} /> : <TokenPicker
          label="Token A"
          token={tokenA}
          priceSource={priceSources.a}
          universe={universe}
          gainers={gainers}
          hideBridged={hideBridged}
          onHideBridgedChange={setHideBridged}
          member={member}
          onSelect={setTokenA}
        />}
        <button
          onClick={() => {
            if (lpMode) {
              setLpA(lpB);
              setLpB(lpA);
              return;
            }
            const a = tokenA;
            setTokenA(tokenB);
            setTokenB(a);
          }}
          title="Switch assets"
          aria-label="Switch assets"
          className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border-2 border-border bg-card transition-colors hover:border-primary max-sm:relative max-sm:z-10 max-sm:-my-4 max-sm:h-8 max-sm:w-8 max-sm:self-center max-sm:rounded-full"
        >
          <ArrowLeftRight className="h-4 w-4 max-sm:rotate-90" />
        </button>
        {lpMode ? <LpPicker label="LP B" pool={lpB} otherId={lpA?.id ?? null} pools={lpPools} loading={lpList.loading} error={lpList.error} member={member} onSelect={setLpB} /> : <TokenPicker
          label="Token B"
          token={tokenB}
          priceSource={priceSources.b}
          universe={universe}
          gainers={gainers}
          hideBridged={hideBridged}
          onHideBridgedChange={setHideBridged}
          member={member}
          onSelect={setTokenB}
        />}
        </div>

        <div className="relative max-sm:hidden">
          <button
            onClick={() => setMenu((m) => (m === "tf" ? null : "tf"))}
            title="Timeframe"
            className="flex items-center gap-2 rounded-xl border-2 border-border bg-card px-4 py-2.5 text-sm font-semibold transition-colors hover:border-primary max-sm:gap-1 max-sm:px-2"
          >
            {TIMEFRAMES.find((t) => t.k === tf)?.label ?? tf}
            {activeRange ? <span className="font-mono text-xs text-muted-foreground">{activeRange.label}</span> : null}
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          </button>
          <Popover open={menu === "tf"} onClose={() => setMenu(null)} className={tyranoMode ? "w-[25rem]" : "w-[19rem]"}>
            <div className="border-b border-border p-2">
              <p className="mb-1.5 px-1 text-xs font-medium text-muted-foreground">History</p>
              {rangeChips}
            </div>
            <div className="p-1.5">
              {TIMEFRAMES.map((t) => (
                <button
                  key={t.k}
                  onClick={() => {
                    setTf(t.k);
                    setMenu(null);
                  }}
                  className="flex w-full items-center rounded-lg px-3 py-2 text-sm font-semibold transition-colors hover:bg-panel"
                >
                  {t.label}
                  {tf === t.k ? <Check className="ml-auto h-4 w-4 text-primary" /> : null}
                </button>
              ))}
            </div>
          </Popover>
        </div>

        <button
          onClick={resetZoom}
          title="Reset"
          className="flex items-center gap-2 rounded-xl border-2 border-border bg-card px-4 py-2.5 text-sm font-semibold transition-colors hover:border-primary max-sm:hidden"
        >
          <Search className="h-4 w-4" />
          Reset
        </button>

        <div className="flex-1 max-sm:hidden" />

        <div className="relative max-sm:hidden">
          <button
            onClick={() => setBacktestOpen((o) => !o)}
            className={`flex items-center gap-2 rounded-xl border-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
              backtestOpen
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card hover:border-primary"
            }`}
          >
            <FlaskConical className="h-4 w-4" />
            Backtest
          </button>
        </div>

        <div className="relative max-sm:hidden">
          <button
            onClick={toggleReplay}
            aria-pressed={replayOn}
            title="Replay this chart candle by candle"
            className={`flex items-center gap-2 rounded-xl border-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
              replayOn
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card hover:border-primary"
            }`}
          >
            <History className="h-4 w-4" />
            Replay
          </button>
        </div>

        <div className="relative max-sm:hidden">
          <button
            onClick={() => setMenu((m) => (m === "ind" ? null : "ind"))}
            className="flex items-center gap-2 rounded-xl border-2 border-border bg-card px-4 py-2.5 text-sm font-semibold transition-colors hover:border-primary"
          >

            Indicators
            {active.length ? (
              <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">
                {active.length}
              </span>
            ) : null}
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          </button>
          <Popover open={menu === "ind"} onClose={() => setMenu(null)} align="right" className="w-72">
            {indicatorList}
          </Popover>
        </div>

        <button
          onClick={() => setAlertOpen(true)}
          disabled={!tokenA || !tokenB}
          className={`items-center gap-2 rounded-xl border-2 border-border bg-card px-4 py-2.5 text-sm font-semibold transition-colors hover:border-primary disabled:opacity-60 max-sm:hidden ${lpMode ? "hidden" : "flex"}`}
        >
          <BellPlus className="h-4 w-4" />
          Add alert
        </button>

        {sheet === "tf" ? (
          <div className={`${SHEET_BOX} sm:hidden`}>
            <p className="mb-2 text-[13px] font-medium text-muted-foreground">History</p>
            <div className="mb-3">{rangeChips}</div>
            <p className="mb-2 text-[13px] font-medium text-muted-foreground">Timeframe</p>
            <div className="grid grid-cols-4 gap-1.5">
              {TIMEFRAMES.map((t) => (
                <button key={t.k} aria-pressed={tf === t.k} onClick={() => { setTf(t.k); setSheet(null); }}
                  className={`h-10 rounded-xl border font-mono text-[13px] ${tf === t.k ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground"}`}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {sheet === "ind" ? (
          <div className={`${SHEET_BOX} flex max-h-[55dvh] flex-col overflow-hidden max-sm:p-0! sm:hidden`}>{indicatorList}</div>
        ) : null}
        {sheet === "draw" ? (
          <div className={`${SHEET_BOX} sm:hidden`}>
            <p className="mb-2 text-[13px] font-medium text-muted-foreground">Draw</p>
            <div className="grid grid-cols-4 gap-1.5">
              {TOOLS.map(({ k, label, Icon }) => (
                <button key={k} aria-pressed={tool === k}
                  onClick={() => { pendingRef.current = null; draftRef.current = null; setSelectedId(null); setTool(k); redraw(); setSheet(null); }}
                  className={`${SHEET_TILE} ${tool === k ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground"}`}>
                  <Icon className="h-[18px] w-[18px]" />{label}
                </button>
              ))}
              <button onClick={() => { setDrawings((d) => d.slice(0, -1)); setSelectedId(null); }} className={`${SHEET_TILE} border-border bg-card text-muted-foreground`}><Undo2 className="h-[18px] w-[18px]" />Undo</button>
              <button onClick={() => { setDrawings([]); setSelectedId(null); setSheet(null); }} className={`${SHEET_TILE} border-border bg-card text-muted-foreground`}><Eraser className="h-[18px] w-[18px]" />Clear all</button>
              <button onClick={() => { chartRef.current?.timeScale().fitContent(); setSheet(null); }} className={`${SHEET_TILE} border-border bg-card text-muted-foreground`}><Maximize2 className="h-[18px] w-[18px]" />Fit chart</button>
            </div>
          </div>
        ) : null}
        {sheet === "more" ? (
          <div className={`${SHEET_BOX} sm:hidden`}>
            <div className="grid grid-cols-2 gap-2">
              {lpMode ? null : (
                <button onClick={() => { setSheet(null); shareCall(); }} disabled={status !== "idle" || !candles.length}
                  className={`${SHEET_ROW} col-span-2 justify-center border-primary bg-primary font-semibold text-primary-foreground disabled:opacity-60`}>
                  <XIcon className="h-4 w-4 shrink-0" /> Post your call
                </button>
              )}
              {lpMode ? null : (
                <button onClick={() => { setSheet(null); setShareTab("existing"); setShareOpen(true); }} disabled={!tokenA || !tokenB} className={`${SHEET_ROW} border-border bg-card disabled:opacity-60`}>
                  <XIcon className="h-4 w-4 shrink-0" /> Pin to chart
                </button>
              )}
              <button onClick={() => { setSheet(null); setBacktestOpen((o) => !o); }} aria-pressed={backtestOpen} className={`${SHEET_ROW} ${backtestOpen ? "border-primary bg-primary/15" : "border-border bg-card"}`}>
                <FlaskConical className="h-4 w-4 shrink-0" /> Backtest
              </button>
              <button onClick={() => { setSheet(null); toggleReplay(); }} aria-pressed={replayOn} className={`${SHEET_ROW} ${replayOn ? "border-primary bg-primary/15" : "border-border bg-card"}`}>
                <History className="h-4 w-4 shrink-0" /> Replay
              </button>
              {lpMode ? null : (
                <button onClick={() => { setSheet(null); setAlertOpen(true); }} disabled={!tokenA || !tokenB} className={`${SHEET_ROW} border-border bg-card disabled:opacity-60`}>
                  <BellPlus className="h-4 w-4 shrink-0" /> Add alert
                </button>
              )}
              <button onClick={() => { setSheet(null); setDockTab("watchlist"); setDockOpen(true); }} className={`${SHEET_ROW} border-border bg-card`}>
                <Star className="h-4 w-4 shrink-0" /> Watchlist
              </button>
              <button onClick={() => { setSheet(null); setDockTab("community"); setDockOpen(true); }} className={`${SHEET_ROW} border-border bg-card`}>
                <Users className="h-4 w-4 shrink-0" /> Community
              </button>
              <button onClick={() => { setSheet(null); resetZoom(); }} className={`${SHEET_ROW} border-border bg-card`}>
                <Search className="h-4 w-4 shrink-0" /> Reset zoom
              </button>
              {user ? <McpConnectButton member={member} className="h-[46px] w-full rounded-[14px] border" /> : null}
            </div>
          </div>
        ) : null}
        <nav aria-label="Chart controls" className="relative grid grid-cols-5 gap-2 pb-[max(0.25rem,env(safe-area-inset-bottom))] sm:hidden">
          {([
            ["pair", lpMode ? "Pools" : "Pair", <span key="i" className="flex h-5 items-center">
              {tokenA?.image && tokenB?.image ? <>
                <img src={tokenA.image} alt="" className="h-[18px] w-[18px] rounded-full" />
                <img src={tokenB.image} alt="" className="-ml-1.5 h-[18px] w-[18px] rounded-full ring-2 ring-card" />
              </> : <ArrowLeftRight className="h-5 w-5" />}
            </span>],
            ["tf", tfLabel, <Clock key="i" className="h-5 w-5" />],
            ["ind", "Indicators", <span key="i" className="relative"><SlidersHorizontal className="h-5 w-5" />{active.length ? <span className="absolute -right-3 -top-1.5 rounded-full bg-primary px-1 text-[9px] font-semibold leading-[14px] text-primary-foreground">{active.length}</span> : null}</span>],
            ["draw", "Draw", <Pencil key="i" className="h-5 w-5" />],
            ["more", "More", <Ellipsis key="i" className="h-5 w-5" />],
          ] as const).map(([k, label, icon]) => {
            const on = sheet === k || (k === "draw" && !sheet && tool !== "cursor");
            return (
              <button key={k} aria-pressed={sheet === k} aria-label={k === "tf" ? `Timeframe ${label}` : label}
                onClick={() => setSheet((cur) => (cur === k ? null : k))}
                className={`flex h-[54px] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl border text-[10px] font-medium transition-all ${
                  on ? "border-primary bg-primary/15 text-foreground ring-3 ring-primary/15 [&_svg]:text-primary" : "border-border bg-linear-to-b from-card to-panel text-muted-foreground"
                }`}>
                {icon}
                <span className="max-w-full truncate px-1">{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {backtestOpen ? (
        <BacktestPanel
                stopLoss={stopLoss}
                onStopLossChange={setStopLoss}
          candles={candles}
          active={active}
          labels={Object.fromEntries(INDICATORS.map((i) => [i.k, i.label]))}
          colors={paletteFor(palette)}
          onApplyCombo={(keys) =>
            setActive((a) => [...keys, ...a.filter((k) => !isSignalKey(k))])
          }
          onClose={() => setBacktestOpen(false)}
          tucked={replayOn}
        />
      ) : null}
      {user ? (
        <AddAlertDialog open={alertOpen} onClose={() => setAlertOpen(false)} member={member} tokenA={tokenA} tokenB={tokenB} tokens={universe} timeframe={tf} active={active} trailingStop={stopLoss} />
      ) : (
        <AuthDialog open={alertOpen} onClose={() => setAlertOpen(false)} />
      )}
      <ShareCallDialog open={shareOpen} initialTab={shareTab} onClose={() => setShareOpen(false)} a={tokenA?.id ?? ""} b={tokenB?.id ?? ""} symbolA={tokenA?.symbol ?? ""} symbolB={tokenB?.symbol ?? ""}
        image={snapshot} capturing={capturing} onCapture={() => { void refreshSnapshot(); }} member={member}
        account={community.account.data} accountError={community.account.data?.error ?? ""} accountLoading={community.account.isLoading}
        onAccountRefresh={() => community.account.refetch()}
        onImported={call => { community.refresh(); setDockTab("community"); setDockOpen(true); locateCall(call); }} />
    </div>
  );
}
