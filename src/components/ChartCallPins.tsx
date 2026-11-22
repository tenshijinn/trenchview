import { useEffect, useState } from "react";
import type { IChartApi, ISeriesApi, UTCTimestamp } from "lightweight-charts";
import { ExternalLink, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { candleTimeForPost, callReturn, type ChartCall } from "@/lib/community";
import type { Candle } from "@/lib/indicators";
import { placeChartCall } from "@/lib/call-placement";

export function ChartCallPins({ chart, series, candles, calls, bucket, expandAll, focused, onFocus }: {
  chart: IChartApi | null; series: ISeriesApi<"Candlestick"> | null;
  candles: Candle[]; calls: ChartCall[]; bucket: number; expandAll: boolean;
  focused: string | null; onFocus: (id: string | null) => void;
}) {
  const [positions, setPositions] = useState<{ call: ChartCall; x: number; highY: number; lowY: number; width: number; height: number }[]>([]);
  useEffect(() => {
    if (!chart || !series) { setPositions([]); return; }
    let frame = 0, lastTick = 0;
    const update = (now: number) => {
      if (now - lastTick > 100) {
        lastTick = now;
        const range = chart.timeScale().getVisibleRange();
        const width = chart.timeScale().width();
        const height = chart.paneSize().height;
        const byTime = new Map(candles.map(c => [c.time, c]));
        const unique = [...new Map(calls.map(c => [c.tweet_id, c])).values()];
        const next = unique.flatMap(call => {
          const time = candleTimeForPost(Date.parse(call.posted_at) / 1000, bucket);
          const candle = byTime.get(time);
          if (!candle || !range || time < Number(range.from) || time > Number(range.to)) return [];
          const x = chart.timeScale().timeToCoordinate(time as UTCTimestamp);
          const highY = series.priceToCoordinate(candle.high);
          const lowY = series.priceToCoordinate(candle.low);
          if (x == null || highY == null || lowY == null || x < 0 || x > width || lowY < 0 || highY > height) return [];
          return [{ call, x, highY: Math.max(0, highY), lowY: Math.min(height, lowY), width, height }];
        });
        setPositions(prev => JSON.stringify(prev) === JSON.stringify(next) ? prev : next);
      }
      frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [chart, series, calls, candles, bucket]);
  return <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden" aria-label="Pinned X posts">
    {positions.map(({ call, x, highY, lowY, width, height }) => {
      const expanded = focused === call.id || expandAll;
      const { left, top, cardWidth, cardHeight, anchorY, connectorX, connectorY, badgeLeft, badgeTop } = placeChartCall(x, highY, lowY, width, height);
      const pnl = callReturn(call.ratio_at_call, candles.at(-1)?.close);
      return <div key={call.tweet_id}>
        <svg className="absolute inset-0 h-full w-full overflow-visible text-primary" aria-hidden="true">
          <line x1={x} y1={anchorY} x2={expanded ? connectorX : x} y2={expanded ? connectorY : badgeTop + (anchorY > badgeTop ? 28 : 0)} stroke="currentColor" strokeWidth="1" opacity="0.7" />
          <circle cx={x} cy={anchorY} r="2.5" fill="currentColor" />
        </svg>
        {!expanded ?
        <Button size="sm" variant="outline" title={`@${call.author_handle} · ${new Date(call.posted_at).toUTCString()}`} aria-label={`Expand post by ${call.author_handle}`}
          onClick={() => onFocus(focused === call.id ? null : call.id)}
          className="pointer-events-auto absolute h-7 gap-1 rounded-md border-primary bg-card px-2 text-xs shadow-panel"
          style={{ left: badgeLeft, top: badgeTop }}>
          <span className="text-base">𝕏</span>{pnl != null ? <span className={pnl >= 0 ? "text-up" : "text-down"}>{pnl >= 0 ? "+" : ""}{pnl.toFixed(1)}%</span> : null}
        </Button> : null}
        {expanded ? <article className="pointer-events-auto absolute flex flex-col overflow-y-auto rounded-md border border-primary bg-card p-3 text-xs shadow-panel" style={{ left, top, width: cardWidth, height: cardHeight }}>
          <div className="flex items-center justify-between gap-2"><a href={call.tweet_url} target="_blank" rel="noreferrer" className="min-w-0 truncate font-semibold text-primary">𝕏 @{call.author_handle}</a>
            <Button size="icon" variant="ghost" className="h-5 w-5" aria-label="Collapse post" onClick={() => onFocus(null)}><ChevronDown /></Button></div>
          <time className="mt-1 block text-[10px] text-muted-foreground">{new Date(call.posted_at).toISOString().replace("T", " ").replace(".000Z", " UTC")}</time>
          <p className="mt-2 line-clamp-4 break-words leading-relaxed">{call.text}</p>
          <div className="mt-auto flex shrink-0 items-center justify-between border-t border-border pt-2">
            <span className={pnl == null ? "text-muted-foreground" : pnl >= 0 ? "text-up" : "text-down"}>{pnl == null ? "Entry price unavailable" : `${pnl >= 0 ? "+" : ""}${pnl.toFixed(2)}% since call`}</span>
            <a href={call.tweet_url} target="_blank" rel="noreferrer" aria-label="View post on X"><ExternalLink className="h-3 w-3" /></a>
          </div>
        </article> : null}
      </div>;
    })}
  </div>;
}