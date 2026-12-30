import { useEffect, useRef, useState } from "react";
import { pnlText } from "@/lib/chart-replay";

type Offsets = { right: number; bottom: number; hidden: boolean };

/**
 * Backtest strategy return, pinned to the chart's bottom-right corner just inside the
 * price and time axes. It stays in shared chart images on purpose.
 */
export function BacktestPnlBadge({ value, offsets, pane }: {
  /** Strategy return in percent; null when no signal indicator is selected. */
  value: number | null;
  offsets: () => Offsets;
  pane: () => HTMLElement | null;
}) {
  const [pos, setPos] = useState<Offsets>({ right: 88, bottom: 36, hidden: true });
  const offsetsRef = useRef(offsets);
  offsetsRef.current = offsets;
  useEffect(() => {
    const update = () => {
      const next = offsetsRef.current();
      setPos((cur) => (cur.right === next.right && cur.bottom === next.bottom && cur.hidden === next.hidden ? cur : next));
    };
    update();
    const frame = requestAnimationFrame(update);
    const el = pane();
    if (!el || typeof ResizeObserver === "undefined") return () => cancelAnimationFrame(frame);
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [value, pane]);
  const tone = value == null ? "border-border text-muted-foreground" : value >= 0 ? "border-up text-up" : "border-down text-down";
  if (pos.hidden) return null;
  return (
    <div
      data-chart-ui
      data-testid="backtest-pnl"
      title={value == null ? "Turn on a signal indicator to see the backtest's return" : "Backtest strategy return"}
      className={`pointer-events-none absolute z-[15] flex items-baseline gap-2 rounded-[10px] border-[1.5px] bg-card/95 px-2.5 py-1 font-mono shadow-md ${tone}`}
      style={{ right: pos.right, bottom: pos.bottom }}
    >
      <span className="text-[11px] font-semibold text-muted-foreground">PnL</span>
      <span className="text-lg font-bold leading-6 max-sm:text-base">{value == null ? "—" : pnlText(value)}</span>
    </div>
  );
}
