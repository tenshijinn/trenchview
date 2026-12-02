import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, ArrowRightLeft, ChevronUp, Hand, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Token } from "@/lib/market";

/** Presentation only: never derive an executable quote from a chart ratio. */
export function ChartSwapCard({ tokenA, tokenB }: { tokenA: Token | null | undefined; tokenB: Token | null | undefined }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"drag" | "standard">("drag");
  const [amount, setAmount] = useState("");
  const [reversed, setReversed] = useState(false);
  const [dragX, setDragX] = useState<number | null>(null);
  const [overTarget, setOverTarget] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<number | null>(null);
  const id = useId();
  const pay = reversed ? tokenB : tokenA;
  const receive = reversed ? tokenA : tokenB;
  const valid = Boolean(pay && receive && Number.isFinite(Number(amount)) && Number(amount) > 0);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !wrapRef.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const requestSwap = () => {
    if (valid) toast.info("Live Blinks swaps are not connected yet. No transaction was submitted.");
  };
  const resetDrag = () => {
    dragStart.current = null;
    setDragX(null);
    setOverTarget(false);
  };
  const symbol = (token: Token | null | undefined, fallback: string) => token?.symbol ?? fallback;

  return (
    <div ref={wrapRef} data-chart-ui data-snapshot-exclude="true"
      className={`absolute right-3 top-3 z-40 flex max-w-[calc(100%-24px)] flex-col items-end gap-2 ${open ? "w-[min(25vw,440px)] min-w-[min(360px,calc(100%-24px))] max-sm:w-[360px]" : ""}`}
      onPointerMove={(event) => event.stopPropagation()} onDoubleClick={(event) => event.stopPropagation()}>
      <Button variant={open ? "default" : "secondary"} className="border border-border font-mono shadow-panel"
        aria-expanded={open} aria-controls={id} onClick={() => setOpen((value) => !value)}>
        <ArrowRightLeft /> Swap {open ? <ChevronUp /> : null}
      </Button>
      {open ? (
        <section id={id} aria-label="Blinks swap" className="w-full max-h-[calc(100svh-150px)] overflow-y-auto rounded-2xl border border-border bg-card p-5 text-foreground shadow-panel max-sm:p-4">
          <div className="mb-5 flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] text-muted-foreground">Blinks · Preview</span>
            <div role="group" aria-label="Swap mode" className="flex gap-0.5 rounded-full border border-border bg-panel p-0.5">
              {(["drag", "standard"] as const).map((value) => (
                <Button key={value} size="sm" variant={mode === value ? "default" : "ghost"}
                  className="h-6 rounded-full px-2.5 font-mono text-[10px]" aria-pressed={mode === value}
                  onClick={() => { setMode(value); resetDrag(); }}>
                  {value === "drag" ? "Drag-N-Drop" : "Standard"}
                </Button>
              ))}
            </div>
          </div>
          <label htmlFor={`${id}-pay`} className="mb-2.5 block text-sm font-medium">
            You Pay <span className="font-mono font-semibold text-primary">{amount || "0"}</span> of {symbol(pay, "Token A")}
          </label>
          <div className="flex items-center gap-2 rounded-lg border border-border bg-panel p-3 focus-within:border-primary">
            <Input id={`${id}-pay`} aria-label="Amount to pay" type="number" min="0" step="any" inputMode="decimal"
              value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00"
              className="h-8 w-0 min-w-0 flex-1 border-0 px-0 font-mono text-xl shadow-none focus-visible:ring-0 md:text-xl" />
            <span className="max-w-[45%] shrink-0 truncate rounded-full border border-border px-2.5 py-1 font-mono text-xs" title={pay?.name}>{symbol(pay, "Token A")}</span>
          </div>
          {mode === "drag" ? (
            <div className="relative my-5 flex h-28 items-start justify-between">
              <div className="relative z-10 flex w-20 shrink-0 flex-col items-center gap-2" style={{ transform: `translateX(${dragX ?? 0}px)` }}>
                <Button variant="ghost" aria-label={`Swap ${symbol(pay, "Token A")} for ${symbol(receive, "Token B")}`}
                  title="Drag onto the other coin to swap" disabled={!valid}
                  className="swap-coin h-[74px] w-[74px] touch-none rounded-full border-2 border-primary bg-panel p-3 text-primary hover:bg-panel"
                  onPointerDown={(event) => {
                    if (!valid || event.button !== 0) return;
                    dragStart.current = event.clientX;
                    event.currentTarget.setPointerCapture(event.pointerId);
                    setDragX(0);
                  }}
                  onPointerMove={(event) => {
                    if (dragStart.current === null) return;
                    setDragX(event.clientX - dragStart.current);
                    const target = targetRef.current?.getBoundingClientRect();
                    setOverTarget(Boolean(target && event.clientX >= target.left && event.clientX <= target.right && event.clientY >= target.top && event.clientY <= target.bottom));
                  }}
                  onPointerUp={() => { if (overTarget) requestSwap(); resetDrag(); }}
                  onPointerCancel={resetDrag}
                  onClick={(event) => { if (event.detail === 0) requestSwap(); }}>
                  {pay?.image ? <img src={pay.image} alt="" draggable={false} className="h-10 w-10 rounded-full object-contain" /> : <span className="font-mono text-2xl">$</span>}
                </Button>
                <span className="max-w-full truncate font-mono text-[11px] text-muted-foreground">{symbol(pay, "Token A")}</span>
              </div>
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-20 top-6 flex flex-col items-center gap-2 text-primary">
                <div className="flex w-full items-center gap-1"><Hand className="h-6 w-6 shrink-0 text-muted-foreground" /><span className="swap-trail h-1 flex-1" /><ArrowRight className="h-4 w-4 shrink-0" /></div>
                <span className="font-mono text-[10px] text-muted-foreground">Drag to swap</span>
              </div>
              <div className="flex w-20 shrink-0 flex-col items-center gap-2">
                <div ref={targetRef} className={`swap-coin grid h-[74px] w-[74px] place-items-center rounded-full border-2 bg-panel transition-transform motion-reduce:transition-none ${overTarget ? "scale-105 border-up text-up" : "border-border text-muted-foreground"}`}>
                  {receive?.image ? <img src={receive.image} alt="" draggable={false} className="h-10 w-10 rounded-full object-contain" /> : <span className="font-mono text-2xl">$</span>}
                </div>
                <span className="max-w-full truncate font-mono text-[11px] text-muted-foreground">{symbol(receive, "Token B")}</span>
              </div>
            </div>
          ) : (
            <div className="my-3 flex justify-center"><Button size="icon" variant="ghost" title="Reverse swap direction" aria-label="Reverse swap direction" onClick={() => setReversed((value) => !value)}><ArrowRightLeft /></Button></div>
          )}
          <label htmlFor={`${id}-receive`} className="mb-2.5 block text-sm font-medium">You Receive <span className="font-mono text-primary">—</span> of {symbol(receive, "Token B")}</label>
          <div className="flex items-center gap-2 rounded-lg border border-border bg-panel/60 p-3 text-muted-foreground">
            <Input id={`${id}-receive`} aria-label="Amount to receive" value="—" readOnly tabIndex={-1} className="h-8 w-0 min-w-0 flex-1 border-0 px-0 font-mono text-xl shadow-none focus-visible:ring-0 md:text-xl" />
            <span className="max-w-[45%] shrink-0 truncate rounded-full border border-border px-2.5 py-1 font-mono text-xs" title={receive?.name}>{symbol(receive, "Token B")}</span>
          </div>
          <p role="status" className="mt-3 text-xs text-muted-foreground">Live quotes and wallet execution not connected.</p>
          {mode === "standard" ? <div className="mt-5 flex justify-end"><Button variant="outline" disabled={!valid} onClick={requestSwap} className="swap-start relative h-11 px-5 font-mono font-semibold"><span className="swap-gradient-text">Start Swap</span><sup className="swap-gradient-text text-[9px]">BLINK</sup></Button></div> : null}
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)} className="sr-only focus:not-sr-only"><X /> Close swap</Button>
        </section>
      ) : null}
    </div>
  );
}