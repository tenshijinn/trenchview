/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Check,
  ChevronDown,
  Crosshair,
  Eraser,
  Maximize2,
  Minus,
  MoveDiagonal,
  Ruler,
  Smile,
  Square,
  TrendingUp,
  Type,
  Undo2,
  FlaskConical,
  Search,
  Star,
  ArrowDown,
  Ellipsis,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
} from "lucide-react";
import { Popover } from "./Popover";
import { TokenPicker } from "./TokenPicker";
import { AccountButton } from "./AccountButton";
import { McpConnectButton } from "./McpSetupDialog";
import { BacktestPanel } from "./BacktestPanel";
import { WatchlistDock } from "./WatchlistDock";
import { CommunityPanel } from "./CommunityPanel";
import { ChartCallPins } from "./ChartCallPins";
import { ShareCallDialog } from "./ShareCallDialog";
import { XIcon } from "./XIcon";
import { Button } from "@/components/ui/button";
import { useChartCalls } from "@/hooks/useChartCalls";
import { captureChart } from "@/lib/chart-snapshot";
import { candleTimeForPost, callsForChart, type ChartCall } from "@/lib/community";
import { listWatchlist, addWatch, removeWatch, type WatchItem } from "@/lib/watchlist.functions";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { CHART_THEME, PALETTES, paletteFor } from "@/lib/chart-palettes";
import { cachedMarket, storeMarket, TF_WORDS, TIMEFRAMES, type Token } from "@/lib/market";
import { getMarketTokens, getRatioCandles } from "@/lib/market.functions";
import darkLogoAsset from "@/assets/trenchorsview-dark-logo.png.asset.json";
import lightLogoAsset from "@/assets/trenchorsview-light-logo.png.asset.json";
import darkWatermarkAsset from "@/assets/chart-watermark-dark.png.asset.json";
import lightWatermarkAsset from "@/assets/chart-watermark-light.png.asset.json";

import { isSignalKey, runBacktest } from "@/lib/backtest";
import type { Candle } from "@/lib/indicators";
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
  | { type: "trend" | "ruler" | "rect"; p1: Point; p2: Point }
  | { type: "hline"; p1: Point; p2?: undefined }
  | { type: "text" | "emoji"; p1: Point; p2?: undefined; content: string };

const INDICATORS = [
  { k: "ema", label: "EMA (21 / 55)", pane: "main" },
  { k: "sma", label: "SMA (200)", pane: "main" },
  { k: "bb", label: "Bollinger Bands", pane: "main" },
  { k: "supertrend", label: "Supertrend", pane: "main" },
  { k: "vwap", label: "VWAP Bands", pane: "main" },
  { k: "sr", label: "Support & Resistance", pane: "main" },
  { k: "fib", label: "Auto Fibonacci", pane: "main" },
  { k: "rsi", label: "RSI (14)", pane: "sub" },
  { k: "macd", label: "MACD (12, 26, 9)", pane: "sub" },
  { k: "adx", label: "ADX / DI (14)", pane: "sub" },
] as const;

const TOOLS = [
  { k: "cursor", label: "Cursor", Icon: Crosshair },
  { k: "trend", label: "Trend line", Icon: TrendingUp },
  { k: "hline", label: "Horizontal line", Icon: Minus },
  { k: "rect", label: "Rectangle", Icon: Square },
  { k: "ruler", label: "Measure move", Icon: Ruler },
  { k: "text", label: "Text label", Icon: Type },
  { k: "emoji", label: "Sticker", Icon: Smile },
] as const;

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
  const [toolsOpen, setToolsOpen] = useState(false);
  const [palette, setPalette] = useState("classic");
  const [universe, setUniverse] = useState<Token[]>([]);
  const [gainers, setGainers] = useState<Token[]>([]);
  const [member, setMember] = useState(false);

  const [hideBridged, setHideBridged] = useState(true);
  const [tokenA, setTokenA] = useState<Token | null>(null);
  const [tokenB, setTokenB] = useState<Token | null>(null);
  const { user } = useAuth();
  const [watch, setWatch] = useState<WatchItem[]>([]);
  const [dockOpen, setDockOpen] = useState(false);
  const [dockTab, setDockTab] = useState<"watchlist" | "community">("watchlist");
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
  const visibleCalls = useMemo(() => {
    const calls = callsForChart(community.entries, tokenA?.id, tokenB?.id, user?.id, showCommunity);
    if (selectedCall && focusedCall === selectedCall.id && selectedCall.token_a === tokenA?.id && selectedCall.token_b === tokenB?.id && !calls.some(c => c.id === selectedCall.id)) calls.push(selectedCall);
    return calls;
  }, [community.entries, tokenA?.id, tokenB?.id, showCommunity, user?.id, selectedCall, focusedCall]);
  const loadWatch = useCallback(() => {
    if (!user) return setWatch([]);
    listWatchlist().then((r) => setWatch(r.items)).catch(() => {});
  }, [user]);
  useEffect(() => { loadWatch(); }, [loadWatch, member]);
  useEffect(() => {
    const t = setTimeout(() => window.dispatchEvent(new Event("resize")), 50);
    return () => clearTimeout(t);
  }, [dockOpen]);
  const [tf, setTf] = useState("1d");
  const [candles, setCandles] = useState<Candle[]>([]);
  const [loadedChart, setLoadedChart] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error" | "empty">("idle");
  const [active, setActive] = useState<string[]>([]);
  const [tool, setTool] = useState<string>("cursor");
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [menu, setMenu] = useState<null | "ind" | "pal" | "tf" | "more" | "ind-m">(null);
  const [backtestOpen, setBacktestOpen] = useState(false);
  const [stopLoss, setStopLoss] = useState(false);
  const [takeProfit, setTakeProfit] = useState(false);
  const backtestRef = useRef<HTMLDivElement>(null);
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
  useEffect(() => {
    const cached = cachedMarket();
    const cachedAll = [...cached.gainers, ...cached.rest];
    if (cachedAll.length) {
      setGainers(cached.gainers);
      setUniverse(cachedAll);
    }
    let cancelled = false;

    const fallbackToken = (id: string): Token => ({
      id,
      symbol: id.toUpperCase(),
      name: id,
      image: "",
      chg: null,
      remote: true,
    });


    void getMarketTokens()
      .then((m) => {
        if (cancelled) return;
        setMember(m.member);
        const all = [...m.gainers, ...m.rest];
        if (!all.length) return;
        setGainers(m.gainers);
        setUniverse(all);
        storeMarket(m);
        const linkA = initialA ? all.find((coin) => coin.id === initialA) : undefined;
        const linkB = initialB ? all.find((coin) => coin.id === initialB) : undefined;
        const usable = (t: Token | undefined) =>
          !!t && (m.member || !t.locked);
        if (linkA && linkB && usable(linkA) && usable(linkB)) {
          setTokenA(linkA);
          setTokenB(linkB);
        } else if (m.member && initialA && initialB) {
          setTokenA(linkA ?? fallbackToken(initialA));
          setTokenB(linkB ?? fallbackToken(initialB));
        } else {
          // Default pair: today's two strongest 24h movers.
          setTokenA(m.gainers[0] ?? all[0] ?? null);
          setTokenB(m.gainers[1] ?? all[1] ?? null);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setTokenA(cachedAll[0] ?? null);
        setTokenB(cachedAll[1] ?? null);
      });

    return () => {
      cancelled = true;
    };
  }, [initialA, initialB]);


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
    if (!tokenA || !tokenB || tokenA.id === tokenB.id) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setStatus("loading");
    setCandles([]);

    const load = (attempt: number) => {
      getRatioCandles({ data: { a: tokenA.id, b: tokenB.id, tf } })
        .then((c: Candle[]) => {
          if (cancelled) return;
          if (c.length) {
            setCandles(c);
            setLoadedChart(JSON.stringify([tokenA.id, tokenB.id, tf]));
            setStatus("idle");
          } else if (attempt < 1) {
            timer = setTimeout(() => load(attempt + 1), 4000);
          } else {
            setCandles([]);
            setStatus("empty");
          }
        })
        .catch(() => {
          if (cancelled) return;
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
  }, [tokenA, tokenB, tf]);

  /* ---------- theme / palette options ---------- */
  function themeOptions() {
    const t = themeColors(dark);
    return {
      localization: { locale: "en-US" },
      layout: {
        // Keep the chart canvas transparent so the branded watermark remains
        // behind the bars while the surrounding workspace supplies the surface.
        background: { color: "transparent" },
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
  useEffect(() => {
    if (!ready || !seriesRef.current) return;
    seriesRef.current.setData(candles);
    // Fit on the next frame too: the panes can still be resizing on first paint.
    chartRef.current.timeScale().fitContent();
    requestAnimationFrame(() => {
      chartRef.current?.timeScale().fitContent();
      redraw();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, candles]);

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

    const line = (data: any[], color: string, width = 2, onSub = false) => {
      const target = onSub ? sub : chart;
      const s = target.addLineSeries({
        color,
        lineWidth: width,
        priceLineVisible: false,
        lastValueVisible: onSub,
      });
      s.setData(data);
      (onSub ? extrasRef.current.sub : extrasRef.current.main).push(s);
    };

    if (active.includes("ema")) {
      line(pack(ema(closes, 21)), p.line, 2);
      line(pack(ema(closes, 55)), p.line2, 2);
    }
    if (active.includes("sma")) line(pack(sma(closes, 200)), p.line2, 2);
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
  }, [ready, candles, active, palette, dark]);

  /* ---------- backtest ---------- */
  const signalKeys = useMemo(() => active.filter(isSignalKey), [active]);
  const backtest = useMemo(
    () => (backtestOpen ? runBacktest(candles, signalKeys, stopLoss, takeProfit) : null),
    [backtestOpen, candles, signalKeys, stopLoss, takeProfit],
  );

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


  /* ---------- drawing overlay ---------- */
  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    const host = mainRef.current;
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!canvas || !host || !chart || !series) return;

    const rect = host.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, rect.width * dpr);
    canvas.height = Math.max(1, rect.height * dpr);
    canvas.style.width = rect.width + "px";
    canvas.style.height = rect.height + "px";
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
    const coord = (pt: Point) => {
      const x = chart.timeScale().timeToCoordinate(pt.time as any);
      const y = series.priceToCoordinate(pt.price);
      return x == null || y == null ? null : { x, y };
    };
    const dot = (c: { x: number; y: number }, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 3.5, 0, 7);
      ctx.fill();
    };

    for (const d of drawingsRef.current) {
      const a = coord(d.p1);
      if (!a) continue;
      const b = d.p2 ? coord(d.p2) : null;

      if (d.type === "trend" && b) {
        ctx.strokeStyle = p.line;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        dot(a, p.line);
        dot(b, p.line);
      } else if (d.type === "hline") {
        ctx.strokeStyle = p.line2;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(0, a.y);
        ctx.lineTo(rect.width, a.y);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (d.type === "rect" && b) {
        ctx.strokeStyle = p.line;
        ctx.fillStyle = p.line + "22";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
        ctx.fill();
        ctx.stroke();
      } else if (d.type === "ruler" && b) {
        const pct = ((d.p2!.price - d.p1.price) / d.p1.price) * 100;
        const col = pct >= 0 ? p.up : p.down;
        ctx.fillStyle = col + "22";
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
        ctx.fill();
        ctx.stroke();
        const mins = Math.round((d.p2!.time - d.p1.time) / 60);
        const dur = mins < 60 ? mins + "m" : mins < 1440 ? (mins / 60).toFixed(1) + "h" : (mins / 1440).toFixed(1) + "d";
        const label = `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%  •  ${dur}`;
        ctx.font = "600 12px 'IBM Plex Mono', monospace";
        const w = ctx.measureText(label).width + 14;
        const bx = (a.x + b.x) / 2 - w / 2;
        const by = Math.min(a.y, b.y) - 26;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(bx, by, w, 20, 6);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.fillText(label, bx + 7, by + 14);
      } else if (d.type === "text") {
        ctx.font = "600 13px 'IBM Plex Sans', sans-serif";
        const w = ctx.measureText(d.content).width + 12;
        ctx.fillStyle = themeColors(dark).card;
        ctx.strokeStyle = p.line;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(a.x - w / 2, a.y - 11, w, 22, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = themeColors(dark).text;
        ctx.fillText(d.content, a.x - w / 2 + 6, a.y + 4);
      } else if (d.type === "emoji") {
        ctx.font = "26px serif";
        ctx.fillText(d.content, a.x - 13, a.y + 9);
      }
    }

    const pending = pendingRef.current;
    const hover = hoverRef.current;
    if (pending && hover) {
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
  }, [palette, dark]);

  useEffect(() => {
    redraw();
  }, [redraw, drawings, showSub]);

  useEffect(() => {
    const onResize = () => redraw();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [redraw]);

  const dataAt = (x: number, y: number): Point | null => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series) return null;
    const time = chart.timeScale().coordinateToTime(x);
    const price = series.coordinateToPrice(y);
    return time != null && price != null ? { time: Number(time), price: Number(price) } : null;
  };

  const onCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (tool === "cursor") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pt = dataAt(e.clientX - rect.left, e.clientY - rect.top);
    if (!pt) return;

    if (tool === "hline") {
      setDrawings((d) => [...d, { type: "hline", p1: pt }]);
      setTool("cursor");
      return;
    }
    if (tool === "text" || tool === "emoji") {
      const content =
        tool === "text" ? window.prompt("Label text:") : window.prompt("Emoji / sticker:", "🚀");
      if (content) setDrawings((d) => [...d, { type: tool, p1: pt, content }]);
      setTool("cursor");
      return;
    }
    if (!pendingRef.current) {
      pendingRef.current = pt;
    } else {
      const p1 = pendingRef.current;
      pendingRef.current = null;
      hoverRef.current = null;
      setDrawings((d) => [...d, { type: tool as "trend" | "ruler" | "rect", p1, p2: pt }]);
      setTool("cursor");
    }
  };

  const onCanvasMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!pendingRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    hoverRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    redraw();
  };

  /* ---------- header stats ---------- */
  const last = candles[candles.length - 1];
  const prev = candles.length >= 2 ? candles[candles.length - 2] : candles[0];
  const pct = last && prev ? ((last.close - prev.close) / prev.close) * 100 : null;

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
    const find = (id: string, sym: string) =>
      universe.find((t) => t.id === id) ?? ({ id, symbol: sym, name: sym, image: "", chg: null, remote: true } as Token);
    setTokenA(find(w.token_a, w.symbol_a));
    setTokenB(find(w.token_b, w.symbol_b));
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
    if (!pendingCall || !ready || status !== "idle" || loadedChart !== JSON.stringify([pendingCall.token_a, pendingCall.token_b, tf]) || tokenA?.id !== pendingCall.token_a || tokenB?.id !== pendingCall.token_b || !candles.length) return undefined;
    const bucket = TIMEFRAMES.find(t => t.k === tf)?.bucket ?? 86400;
    const time = candleTimeForPost(Date.parse(pendingCall.posted_at) / 1000, bucket);
    if (candles.some(c => c.time === time)) {
      const frame = requestAnimationFrame(() => {
        chartRef.current?.timeScale().setVisibleRange({ from: time - bucket * 12, to: time + bucket * 12 });
        setPendingCall(null);
      });
      return () => cancelAnimationFrame(frame);
    }
    toast.info("This post is outside the available price history.");
    setPendingCall(null);
    return undefined;
  }, [pendingCall, ready, status, loadedChart, tokenA?.id, tokenB?.id, candles, tf]);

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
                <button
                  key={it.k}
                  onClick={() =>
                    setActive((a) =>
                      a.includes(it.k) ? a.filter((x) => x !== it.k) : [...a, it.k],
                    )
                  }
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors hover:bg-panel"
                >
                  {it.label}
                  <span className="ml-auto text-[10px] uppercase text-muted-foreground">
                    {it.pane === "sub" ? "pane" : "overlay"}
                  </span>
                  {active.includes(it.k) ? <Check className="h-4 w-4 text-primary" /> : null}
                </button>
              ))}
            </div>
          </>
  );
  return (
    <div className="flex min-h-screen flex-col gap-3 p-3 sm:p-4">
      <header className="flex flex-wrap items-center justify-between gap-2 px-1 sm:gap-3 sm:px-2">
        <a href="/" className="shrink-0" aria-label="TrenchView home">
          <img
            src={dark ? darkLogoAsset.url : lightLogoAsset.url}
            alt="TrenchView"
            className="h-8 w-auto max-w-[120px] object-contain sm:h-10 sm:max-w-[190px]"
          />
        </a>
        <p className="order-last basis-full text-sm font-semibold md:hidden">
          {tokenA && tokenB && pct != null ? (
            <>
              <span className="text-primary">${tokenA.symbol}</span> is{" "}
              <span className={pct >= 0 ? "text-up" : "text-down"}>
                {pct >= 0 ? "up" : "down"} {Math.abs(pct).toFixed(2)}%
              </span>{" "}
              against <span className="text-primary">${tokenB.symbol}</span> in the last{" "}
              <span className="text-muted-foreground">{TF_WORDS[tf]}</span>
            </>
          ) : (
            <span className="text-muted-foreground">Select two tokens to compare…</span>
          )}
        </p>
        <div className="flex items-center gap-2">
          <McpConnectButton member={member} />
          <AccountButton member={member} dark={dark} onToggleDark={() => setDark((d) => !d)} onCyclePalette={() => setPalette((cur) => PALETTES[(PALETTES.findIndex((p) => p.k === cur) + 1) % PALETTES.length]!.k)} />
        </div>
      </header>

      <div ref={snapshotRef} className="panel-frame relative flex min-h-[62vh] flex-1 flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 pb-1.5 pt-3.5 max-sm:gap-2 max-sm:px-3 max-sm:pt-2.5">
          <div className="flex min-w-0 items-center gap-2 text-lg font-bold max-sm:gap-1.5 max-sm:text-sm">
            <span className="truncate">
              ${tokenA?.symbol ?? "Token A"} <span className="text-muted-foreground">/</span>{" "}
              ${tokenB?.symbol ?? "Token B"}
            </span>
            <button
              onClick={toggleStar}
              title={saved ? "Remove from watchlist" : "Save to watchlist"}
              aria-label={saved ? "Remove from watchlist" : "Save to watchlist"}
              className="shrink-0 text-muted-foreground transition-colors hover:text-primary"
            >
              <Star className={`h-[18px] w-[18px] max-sm:h-4 max-sm:w-4 ${saved ? "fill-primary text-primary" : ""}`} />
            </button>
        <p className="ml-3 hidden text-sm font-semibold md:block">
          {tokenA && tokenB && pct != null ? (
            <>
              <span className="text-primary">${tokenA.symbol}</span> is{" "}
              <span className={pct >= 0 ? "text-up" : "text-down"}>
                {pct >= 0 ? "up" : "down"} {Math.abs(pct).toFixed(2)}%
              </span>{" "}
              against <span className="text-primary">${tokenB.symbol}</span> in the last{" "}
              <span className="text-muted-foreground">{TF_WORDS[tf]}</span>
            </>
          ) : (
            <span className="text-muted-foreground">Select two tokens to compare…</span>
          )}
        </p>
          </div>
          <div className="flex shrink-0 items-center justify-end gap-2 text-xs text-muted-foreground max-sm:text-[10px]"><span className="whitespace-nowrap">{last ? `${last.close.toPrecision(5)} · ` : ""}TrenchView · {TIMEFRAMES.find(t => t.k === tf)?.label}</span><Button variant="outline" size="sm" className="max-sm:hidden" data-snapshot-exclude="true" onClick={shareCall} disabled={status !== "idle" || !candles.length}><XIcon className="h-4 w-4 shrink-0" /> Post Your Call</Button><Button variant="outline" size="sm" className="max-sm:hidden" data-snapshot-exclude="true" title="Add an existing post" onClick={() => { setShareTab("existing"); setShareOpen(true); }} disabled={!tokenA || !tokenB}><XIcon className="h-4 w-4 shrink-0" /> Pin to Chart</Button></div>
        </div>

        <div className="relative flex min-h-0 flex-1 max-sm:flex-wrap">
          {!toolsOpen ? (
            <button data-snapshot-exclude="true" onClick={() => setToolsOpen(true)} aria-label="Show drawing tools" title="Show drawing tools"
              className="absolute left-0 top-3 z-30 flex h-9 w-5 items-center justify-center rounded-r-lg border border-l-0 border-border bg-panel text-muted-foreground shadow sm:hidden">
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : null}
          <div data-snapshot-exclude="true" className={`flex w-[52px] shrink-0 flex-col items-center gap-1 border-r border-border bg-panel py-2.5 max-sm:absolute max-sm:left-0 max-sm:top-0 max-sm:z-30 max-sm:rounded-br-xl max-sm:border-b max-sm:shadow-lg ${toolsOpen ? "" : "max-sm:hidden"}`}>
            <button onClick={() => setToolsOpen(false)} aria-label="Hide drawing tools" title="Hide drawing tools"
              className="flex h-7 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-card sm:hidden">
              <ChevronLeft className="h-4 w-4" />
            </button>
            {TOOLS.map(({ k, label, Icon }) => (
              <button
                key={k}
                title={label}
                onClick={() => {
                  pendingRef.current = null;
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
              onClick={() => setDrawings((d) => d.slice(0, -1))}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
            >
              <Undo2 className="h-[18px] w-[18px]" />
            </button>
            <button
              title="Clear drawings"
              onClick={() => setDrawings([])}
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

          <div className="relative flex min-h-0 min-w-0 flex-1 flex-col max-sm:min-h-[400px] max-sm:basis-full">
            <div className="pointer-events-none absolute inset-0 z-[1] flex min-h-0 items-center justify-center overflow-hidden" aria-hidden="true">
              <img
                src={dark ? darkWatermarkAsset.url : lightWatermarkAsset.url}
                alt=""
                className="h-auto w-[min(62%,620px)] max-w-[calc(100%-48px)] object-contain opacity-33 grayscale"
              />
            </div>
            <div ref={mainRef} className="relative z-[2] min-h-0 flex-1" />
            {ready && status === "idle" ? <ChartCallPins chart={chartRef.current} series={seriesRef.current} candles={candles} calls={visibleCalls} bucket={TIMEFRAMES.find(t => t.k === tf)?.bucket ?? 86400} expandAll={expandCalls} focused={focusedCall} onFocus={setFocusedCall} /> : null}
            <canvas
              ref={canvasRef}
              onClick={onCanvasClick}
              onMouseMove={onCanvasMove}
              className={`absolute left-0 top-0 z-10 ${
                tool === "cursor" ? "pointer-events-none" : "cursor-crosshair"
              }`}
            />
            <div
              ref={subRef}
              className="border-t border-border transition-all"
              style={{ height: showSub ? 160 : 0 }}
            />
            {status !== "idle" || !candles.length ? (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-card/70 px-6 text-center text-sm text-muted-foreground">
                {status === "loading"
                  ? `Loading ${tokenA?.symbol ?? ""} / ${tokenB?.symbol ?? ""} …`
                  : status === "empty"
                  ? "Not enough price history for this timeframe — try a shorter one."
                  : status === "error"
                    ? "Couldn't load this pair from either market feed. Wait a moment and retry."
                    : "Pick two tokens below to load the ratio chart."}
              </div>
            ) : null}
          </div>
          <WatchlistDock
            open={dockOpen}
            onToggle={() => setDockOpen((o) => !o)}
            member={member}
            signedIn={!!user}
            actions={
              <div className="flex gap-2 sm:hidden">
                <Button variant="outline" size="sm" onClick={shareCall} disabled={status !== "idle" || !candles.length}><XIcon className="h-4 w-4 shrink-0" /> Post Your Call</Button>
                <Button variant="outline" size="sm" title="Add an existing post" onClick={() => { setShareTab("existing"); setShareOpen(true); }} disabled={!tokenA || !tokenB}><XIcon className="h-4 w-4 shrink-0" /> Pin to Chart</Button>
              </div>
            }
            items={watch}
            onPick={pickWatch}
            onRemove={async (id) => { await removeWatch({ data: { id } }).catch(() => {}); loadWatch(); }}
            tab={dockTab}
            onTabChange={setDockTab}
            community={<CommunityPanel a={tokenA?.id ?? ""} b={tokenB?.id ?? ""} userId={user?.id}
              calls={community.feedEntries} followed={community.followed} showCommunity={showCommunity} onShowCommunity={value => { setShowCommunity(value); setFocusedCall(null); setSelectedCall(null); }}
              current={status === "idle" ? last?.close : undefined} loading={community.feed.isLoading} error={community.feed.isError}
              more={community.feed.hasNextPage} loadingMore={community.feed.isFetchingNextPage} onMore={() => { void community.feed.fetchNextPage(); }}
              onRefresh={community.refresh} onFocus={locateCall} />}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 px-2 pb-2 max-sm:gap-1.5 max-sm:px-0">
        <TokenPicker
          label="Token A"
          token={tokenA}
          universe={universe}
          gainers={gainers}
          hideBridged={hideBridged}
          onHideBridgedChange={setHideBridged}
          member={member}
          onSelect={setTokenA}
        />
        <TokenPicker
          label="Token B"
          token={tokenB}
          universe={universe}
          gainers={gainers}
          hideBridged={hideBridged}
          onHideBridgedChange={setHideBridged}
          member={member}
          onSelect={setTokenB}
        />
        <button
          onClick={() => {
            const a = tokenA;
            setTokenA(tokenB);
            setTokenB(a);
          }}
          title="Invert the pair"
          className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border-2 border-border bg-card transition-colors hover:border-primary max-sm:hidden"
        >
          <MoveDiagonal className="h-4 w-4" />
        </button>

        <div className="relative">
          <button
            onClick={() => setMenu((m) => (m === "tf" ? null : "tf"))}
            title="Timeframe"
            className="flex items-center gap-2 rounded-xl border-2 border-border bg-card px-4 py-2.5 text-sm font-semibold transition-colors hover:border-primary max-sm:gap-1 max-sm:px-2"
          >
            {TIMEFRAMES.find((t) => t.k === tf)?.label ?? tf}
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          </button>
          <Popover open={menu === "tf"} onClose={() => setMenu(null)} className="w-36">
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

        <div className="relative sm:hidden">
          <button
            onClick={() => setMenu((m) => (m === "more" ? null : "more"))}
            title="More actions"
            aria-label="More actions"
            className="flex h-[42px] w-9 items-center justify-center rounded-xl border-2 border-border bg-card transition-colors hover:border-primary"
          >
            <Ellipsis className="h-4 w-4" />
          </button>
          <Popover open={menu === "more"} onClose={() => setMenu(null)} align="right" className="w-44">
            <div className="p-1.5">
              <button
                onClick={() => {
                  const a = tokenA;
                  setTokenA(tokenB);
                  setTokenB(a);
                  setMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors hover:bg-panel"
              >
                <MoveDiagonal className="h-4 w-4" />
                Invert pair
              </button>
              <button
                onClick={() => {
                  resetZoom();
                  setMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors hover:bg-panel"
              >
                <Search className="h-4 w-4" />
                Reset
              </button>
              <button
                onClick={() => {
                  setBacktestOpen((o) => !o);
                  setMenu(null);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors hover:bg-panel"
              >
                <FlaskConical className="h-4 w-4" />
                Backtest
                {backtestOpen ? <Check className="ml-auto h-4 w-4 text-primary" /> : null}
              </button>
              <button
                onClick={() => setMenu("ind-m")}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors hover:bg-panel"
              >
                <SlidersHorizontal className="h-4 w-4" />
                Indicators
                {active.length ? <span className="ml-auto rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{active.length}</span> : null}
              </button>
            </div>
          </Popover>
          <Popover open={menu === "ind-m"} onClose={() => setMenu(null)} align="right" className="w-72">
            {indicatorList}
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

        <div className="flex-1" />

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

        {backtestOpen ? (
          <button
            onClick={() =>
              backtestRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
            }
            className="see-backtest flex items-center gap-2 rounded-xl border-2 px-4 py-2.5 text-sm font-semibold"
          >
            See Backtest
            <ArrowDown className="h-4 w-4" />
          </button>
        ) : null}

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
      </div>

      {backtestOpen ? (
        <div ref={backtestRef} className="scroll-mt-4">
        <BacktestPanel
                stopLoss={stopLoss}
                onStopLossChange={setStopLoss}
                takeProfit={takeProfit}
                onTakeProfitChange={setTakeProfit}
          candles={candles}
          active={active}
          labels={Object.fromEntries(INDICATORS.map((i) => [i.k, i.label]))}
          colors={paletteFor(palette)}
          onApplyCombo={(keys) =>
            setActive((a) => [...keys, ...a.filter((k) => !isSignalKey(k))])
          }
          onClose={() => setBacktestOpen(false)}
        />
        </div>
      ) : null}
      <ShareCallDialog open={shareOpen} initialTab={shareTab} onClose={() => setShareOpen(false)} a={tokenA?.id ?? ""} b={tokenB?.id ?? ""} symbolA={tokenA?.symbol ?? ""} symbolB={tokenB?.symbol ?? ""}
        image={snapshot} capturing={capturing} onCapture={() => { void refreshSnapshot(); }} member={member}
        account={community.account.data} accountError={community.account.data?.error ?? ""} accountLoading={community.account.isLoading}
        onAccountRefresh={() => community.account.refetch()}
        onImported={call => { community.refresh(); setDockTab("community"); setDockOpen(true); locateCall(call); }} />
    </div>
  );
}
