import { useEffect, useRef } from "react";
import { chartKind } from "@/lib/analytics-events";
import { track } from "@/lib/track";

type Asset = { id: string; symbol: string; name?: string | null } | null | undefined;

/**
 * Counts chart activity for the business reports by watching the chart's own state, so the
 * chart's controls and handlers stay untouched. It only observes; it never changes state.
 */
export function useChartTelemetry(state: {
  /** Set by the chart once candles for a pair and timeframe are on screen. */
  loadedChart: string;
  a: Asset;
  b: Asset;
  lpMode: boolean;
  tyranno: boolean;
  /** Times the visitor switched Tyranno Trenches on by hand (a restored preference does not count). */
  tyrannoClicks: number;
  timeframe: string;
  backtestOpen: boolean;
  dockOpen: boolean;
  dockTab: "watchlist" | "community" | "tracking";
  alertOpen: boolean;
  shareOpen: boolean;
}) {
  const latest = useRef(state);
  latest.current = state;
  const lastPair = useRef("");
  const lastBacktest = useRef("");

  const countBacktest = () => {
    const s = latest.current;
    if (!s.backtestOpen || !s.loadedChart || lastBacktest.current === s.loadedChart) return;
    lastBacktest.current = s.loadedChart;
    track("backtest_run", { tf: s.timeframe });
  };

  useEffect(() => {
    const s = latest.current;
    if (!s.loadedChart || !s.a || !s.b) return;
    const pair = `${s.a.id}|${s.b.id}|${s.lpMode}`;
    // A timeframe change redraws the same chart; only a new pair counts as a chart opened.
    if (pair !== lastPair.current) {
      lastPair.current = pair;
      track("chart_opened", {
        pair: `${s.a.symbol}/${s.b.symbol}`.toUpperCase().slice(0, 40),
        kind: chartKind(s.a, s.b, s.lpMode),
        tf: s.timeframe,
        tyranno: s.tyranno,
      });
    }
    countBacktest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.loadedChart]);

  useEffect(() => {
    if (!state.backtestOpen) lastBacktest.current = "";
    else countBacktest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.backtestOpen]);

  useEffect(() => { if (state.tyrannoClicks > 0) track("tyranno_enabled"); }, [state.tyrannoClicks]);
  useEffect(() => {
    if (state.dockOpen) track(state.dockTab === "community" ? "community_opened" : state.dockTab === "tracking" ? "tracking_opened" : "watchlist_opened");
  }, [state.dockOpen, state.dockTab]);
  useEffect(() => { if (state.alertOpen) track("alert_dialog_opened"); }, [state.alertOpen]);
  useEffect(() => { if (state.shareOpen) track("share_opened"); }, [state.shareOpen]);
}
