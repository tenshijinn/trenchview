import { useMemo, useState } from "react";
import { X } from "lucide-react";
import type { Candle } from "@/lib/indicators";
import {
  isSignalKey,
  rankCombos,
  runBacktest,
  SIGNAL_RULES,
  type BacktestResult,
} from "@/lib/backtest";

type Props = {
  candles: Candle[];
  active: string[];
  labels: Record<string, string>;
  colors: { up: string; down: string; line: string };
  onApplyCombo: (keys: string[]) => void;
  onClose: () => void;
  stopLoss: boolean;
  onStopLossChange: (on: boolean) => void;
  takeProfit: boolean;
  onTakeProfitChange: (on: boolean) => void;
};

const pctText = (v: number) => (v >= 0 ? "+" : "") + v.toFixed(2) + "%";
const tone = (v: number) => (v >= 0 ? "text-up" : "text-down");
const usdText = (v: number | null) => (v == null ? "—" : pctText(v));
const usdTone = (v: number | null) => (v == null ? "text-muted-foreground" : tone(v));
const fmtDate = (t: number) =>
  new Date(t * 1000).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "2-digit" });
const fmtRatio = (v: number) => (v >= 1 ? v.toFixed(4) : v.toPrecision(4));

function Curve({
  result,
  colors,
}: {
  result: BacktestResult;
  colors: { up: string; line: string };
}) {
  const pts = result.equity;
  if (pts.length < 2) return null;
  const all = [...pts.map((p) => p.value), ...result.hold.map((p) => p.value)];
  const min = Math.min(...all);
  const max = Math.max(...all);
  const span = max - min || 1;
  const W = 100;
  const H = 34;
  const path = (arr: { value: number }[]) =>
    arr
      .map(
        (p, i) =>
          `${i ? "L" : "M"}${((i / (arr.length - 1)) * W).toFixed(2)},${(
            H -
            ((p.value - min) / span) * H
          ).toFixed(2)}`,
      )
      .join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-24 w-full">
      <path d={path(result.hold)} fill="none" stroke={colors.line} strokeWidth="0.5" opacity="0.5" />
      <path d={path(pts)} fill="none" stroke={colors.up} strokeWidth="0.8" />
    </svg>
  );
}

function Toggle({ label, value, onChange, title }: { label: string; value: boolean; onChange: (on: boolean) => void; title: string }) {
  return (
    <div className="flex items-center rounded-lg border border-border p-0.5 text-[12px] font-semibold" role="group" aria-label={label} title={title}>
      <span className="px-2 text-muted-foreground">{label}</span>
      {[false, true].map((on) => (
        <button
          key={String(on)}
          onClick={() => onChange(on)}
          aria-pressed={value === on}
          className={`rounded-md px-2.5 py-1 transition-colors ${
            value === on ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {on ? "On" : "Off"}
        </button>
      ))}
    </div>
  );
}

export function BacktestPanel({ candles, active, labels, colors, onApplyCombo, onClose, stopLoss, onStopLossChange, takeProfit, onTakeProfitChange }: Props) {
  const [tab, setTab] = useState<"results" | "trades" | "combos">("results");
  const keys = useMemo(() => active.filter(isSignalKey), [active]);
  const result = useMemo(() => runBacktest(candles, keys, stopLoss, takeProfit), [candles, keys, stopLoss, takeProfit]);
  const combos = useMemo(
    () => (tab === "combos" ? rankCombos(candles, keys, stopLoss, takeProfit) : []),
    [tab, candles, keys, stopLoss, takeProfit],
  );
  const ignored = active.filter((k) => !isSignalKey(k));
  const s = result.stats;

  const stats: [string, string, string][] = [
    ["Strategy return", pctText(s.totalReturn), tone(s.totalReturn)],
    ["Buy & hold", pctText(s.buyHold), tone(s.buyHold)],
    ["USD return", usdText(s.usdReturn), usdTone(s.usdReturn)],
    ["50/50 USD hold", usdText(s.usdBasket), usdTone(s.usdBasket)],
    ["Win rate", s.winRate.toFixed(0) + "%", ""],
    ["Trades", String(s.trades), ""],
    ["Max drawdown", "-" + s.maxDrawdown.toFixed(2) + "%", "text-down"],
    ["Avg trade", pctText(s.avgTrade), tone(s.avgTrade)],
    ["Time in market", s.exposure.toFixed(0) + "%", ""],
    ...(stopLoss
      ? ([["Stopped out", `${s.stopped} / ${s.trades}`, s.stopped ? "text-down" : ""]] as [string, string, string][])
      : []),
    ...(takeProfit
      ? ([["Take profit hit", `${s.tookProfit} / ${s.trades}`, s.tookProfit ? "text-up" : ""]] as [string, string, string][])
      : []),
  ];

  return (
    <div className="panel-frame flex max-h-[46vh] flex-col overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <span className="pr-1 text-sm font-bold">Backtest</span>
        {(["results", "trades", "combos"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold capitalize transition-colors ${
              tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t === "combos" ? "Rank combos" : t}
          </button>
        ))}
        <div className="flex-1" />
        <Toggle
          label="Stop Loss"
          value={stopLoss}
          onChange={onStopLossChange}
          title="Adds a safety exit. If the trade drops further than it normally moves (1 ATR, the Average True Range) from where you entered, it closes there instead of waiting for the indicators to turn."
        />
        <Toggle
          label="Take Profit"
          value={takeProfit}
          onChange={onTakeProfitChange}
          title="Locks in gains early. If the trade rises by what it normally moves (1 ATR, the Average True Range) from where you entered, it sells there instead of waiting for the indicators to turn."
        />
        <button
          onClick={onClose}
          aria-label="Close backtest"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-panel hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {!keys.length ? (
        <div className="p-5 text-sm text-muted-foreground">
          Tick at least one signal indicator (EMA, SMA, Bollinger, Supertrend, USD Anchor, VWAP,
          RSI, MACD or ADX) to run a backtest.
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {tab === "results" ? (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Long while {keys.map((k) => SIGNAL_RULES[k]).join(" and ")}. Entries and exits at the
                next candle open. USD return is the dollar result of holding Token A during each
                trade (in dollars between trades), from candle-close USD prices; 50/50 USD hold is
                the USD Anchor basket over the same candles.
                {stopLoss
                  ? " Stop loss is on: if a trade drops further than it normally moves (1 ATR) from entry, it closes there before the indicators turn, then waits for a fresh signal."
                  : ""}
                {takeProfit
                  ? " Take profit is on: if a trade rises by 1 ATR from entry, it sells there, then waits for a fresh signal."
                  : ""}
                {ignored.length
                  ? ` ${ignored.map((k) => labels[k] ?? k).join(", ")} ${ignored.length > 1 ? "are" : "is"} a drawing aid and not used here.`
                  : ""}
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5">
                {stats.map(([label, value, cls]) => (
                  <div key={label} className="rounded-xl bg-panel px-3 py-2">
                    <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
                      {label}
                    </div>
                    <div className={`text-base font-bold ${cls}`}>{value}</div>
                  </div>
                ))}
              </div>
              <div className="rounded-xl bg-panel p-2">
                <div className="px-1 pb-1 text-[11px] uppercase tracking-wide text-muted-foreground">
                  Equity curve vs buy &amp; hold
                </div>
                <Curve result={result} colors={colors} />
              </div>
            </div>
          ) : null}

          {tab === "trades" ? (
            result.trades.length ? (
              <table className="w-full text-left text-[13px]">
                <thead className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="py-1.5 pr-3 font-semibold">Entry</th>
                    <th className="py-1.5 pr-3 font-semibold">Exit</th>
                    <th className="py-1.5 pr-3 font-semibold">In</th>
                    <th className="py-1.5 pr-3 font-semibold">Out</th>
                    <th className="py-1.5 pr-3 font-semibold">Result</th>
                    <th className="py-1.5 pr-3 font-semibold">USD</th>
                    <th className="py-1.5 font-semibold">Exit by</th>
                  </tr>
                </thead>
                <tbody>
                  {result.trades.map((t, i) => (
                    <tr key={i} className="border-t border-border">
                      <td className="py-1.5 pr-3">{fmtDate(t.entryTime)}</td>
                      <td className="py-1.5 pr-3">
                        {t.exitTime ? fmtDate(t.exitTime) : <span className="text-muted-foreground">open</span>}
                      </td>
                      <td className="py-1.5 pr-3 font-mono text-xs">{fmtRatio(t.entry)}</td>
                      <td className="py-1.5 pr-3 font-mono text-xs">{t.exit ? fmtRatio(t.exit) : "—"}</td>
                      <td className={`py-1.5 pr-3 font-semibold ${tone(t.pct)}`}>{pctText(t.pct)}</td>
                      <td className={`py-1.5 pr-3 font-semibold ${usdTone(t.usdPct)}`}>{usdText(t.usdPct)}</td>
                      <td className={`py-1.5 text-xs font-semibold ${t.stopped ? "text-down" : t.tookProfit ? "text-up" : "text-muted-foreground"}`}>
                        {t.stopped ? "Stop loss" : t.tookProfit ? "Take profit" : t.exitTime ? "Signal" : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="p-2 text-sm text-muted-foreground">
                This combination never triggered a trade on the loaded candles.
              </p>
            )
          ) : null}

          {tab === "combos" ? (
            <table className="w-full text-left text-[13px]">
              <thead className="text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="py-1.5 pr-3 font-semibold">Combination</th>
                  <th className="py-1.5 pr-3 font-semibold">Return</th>
                  <th className="py-1.5 pr-3 font-semibold">USD</th>
                  <th className="py-1.5 pr-3 font-semibold">Win rate</th>
                  <th className="py-1.5 font-semibold">Trades</th>
                </tr>
              </thead>
              <tbody>
                {combos.map((row) => (
                  <tr
                    key={row.keys.join("+")}
                    onClick={() => onApplyCombo(row.keys)}
                    className="cursor-pointer border-t border-border transition-colors hover:bg-panel"
                  >
                    <td className="py-1.5 pr-3">{row.keys.map((k) => labels[k] ?? k).join(" + ")}</td>
                    <td className={`py-1.5 pr-3 font-semibold ${tone(row.stats.totalReturn)}`}>
                      {pctText(row.stats.totalReturn)}
                    </td>
                    <td className={`py-1.5 pr-3 font-semibold ${usdTone(row.stats.usdReturn)}`}>
                      {usdText(row.stats.usdReturn)}
                    </td>
                    <td className="py-1.5 pr-3">{row.stats.winRate.toFixed(0)}%</td>
                    <td className="py-1.5">{row.stats.trades}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
        </div>
      )}
    </div>
  );
}
