import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Token } from "@/lib/market";
import { useServerFn } from "@tanstack/react-start";
import { getSwapBlink, getSwapQuote } from "@/lib/swap-blink.functions";
import { blinkUrl } from "@/lib/swap-blink";
import { canShowSwap, type PreparedSwap } from "@/lib/swap-visibility";

/** Opens TrenchView's Jupiter swap Blink; never derive a quote from a chart ratio or sign here. */
export function ChartSwapCard({ tokenA, tokenB, priceScaleWidth }: {
  tokenA: Token | null | undefined;
  tokenB: Token | null | undefined;
  priceScaleWidth: () => number;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"drag" | "standard">("drag");
  const [amount, setAmount] = useState("");
  const [axisWidth, setAxisWidth] = useState(80);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [overTarget, setOverTarget] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLDivElement>(null);
  const coinRef = useRef<HTMLButtonElement>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const id = useId();
  const loadBlink = useServerFn(getSwapBlink);
  const loadQuote = useServerFn(getSwapQuote);
  const pairKey = JSON.stringify([tokenA?.id, tokenB?.id]);
  const [prepared, setPrepared] = useState<PreparedSwap | null>(null);
  const [quote, setQuote] = useState<{ key: string; outputAmount: string | null; loading: boolean; error: string | null } | null>(null);
  const [retry, setRetry] = useState(0);
  const currentBlink = prepared?.pair === pairKey ? prepared : null;
  const validAmount = /^\d+(\.\d+)?$/.test(amount) && Number.isFinite(Number(amount)) && Number(amount) > 0;
  const valid = Boolean(currentBlink?.actionUrl && validAmount);
  const quoteKey = JSON.stringify([pairKey, amount]);
  const currentQuote = quote?.key === quoteKey ? quote : null;
  const receiveAmount = !validAmount ? "—" : currentQuote?.loading ? "…" : currentQuote?.outputAmount ?? (currentQuote?.error ? "—" : "…");

  useEffect(() => {
    if (!tokenA || !tokenB || tokenA.id === tokenB.id || tokenA.id.startsWith("hl:") || tokenB.id.startsWith("hl:")) return;
    let cancelled = false;
    setPrepared(null);
    void loadBlink({ data: { tokenA: tokenA.id, tokenB: tokenB.id } }).then((result) => {
      if (!cancelled) setPrepared({ pair: pairKey, ...result });
    }).catch(() => {
      if (!cancelled) setPrepared({ pair: pairKey, actionUrl: null, inputMint: null, outputMint: null, error: "Couldn't prepare the Blink. Please retry." });
    });
    return () => { cancelled = true; };
  }, [tokenA?.id, tokenB?.id, pairKey, retry, loadBlink]);

  useEffect(() => { setOpen(false); setAmount(""); setQuote(null); resetDrag(); }, [pairKey]);

  useEffect(() => {
    const inputMint = currentBlink?.inputMint;
    const outputMint = currentBlink?.outputMint;
    if (!open || !validAmount || !inputMint || !outputMint) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    const key = quoteKey;
    setQuote({ key, outputAmount: null, loading: true, error: null });
    const timer = window.setTimeout(() => {
      void loadQuote({ data: { inputMint, outputMint, amount } }).then((result) => {
        if (!cancelled) setQuote({ key, ...result, loading: false });
      }).catch(() => {
        if (!cancelled) setQuote({ key, outputAmount: null, loading: false, error: "Live estimate unavailable. You can still open the Blink for a fresh quote." });
      });
    }, 350);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [open, amount, validAmount, quoteKey, currentBlink?.inputMint, currentBlink?.outputMint, loadQuote]);

  useEffect(() => {
    const measure = () => setAxisWidth(priceScaleWidth() || 80);
    measure();
    // The axis can change width after a price update, without a container resize.
    const timer = window.setInterval(measure, 250);
    return () => window.clearInterval(timer);
  }, [priceScaleWidth]);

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
    if (!valid || !currentBlink?.actionUrl) return;
    const action = new URL(currentBlink.actionUrl);
    action.searchParams.set("amount", amount);
    // Synchronous user gesture: the wallet connects and signs inside the Blink, not in this app.
    const link = document.createElement("a");
    link.href = blinkUrl(action.toString());
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.click();
  };
  const resetDrag = () => {
    dragStart.current = null;
    setDrag(null);
    setOverTarget(false);
  };
  const symbol = (token: Token | null | undefined, fallback: string) => token?.symbol ?? fallback;
  const paySymbol = symbol(tokenA, "Token A");
  const receiveSymbol = symbol(tokenB, "Token B");
  const fields = (receive: boolean) => (
    <div className="section">
      <label htmlFor={`${id}-${receive ? "receive" : "pay"}`} className="label">
        You {receive ? "Receive" : "Pay"} <span className="amt">{receive ? receiveAmount : amount || "0"}</span> of {receive ? receiveSymbol : paySymbol}
      </label>
      <div className={`field${receive ? " readonly" : ""}`}>
        {receive ? <input id={`${id}-receive`} aria-label="Estimated amount to receive" value={receiveAmount} readOnly tabIndex={-1} /> :
          <input id={`${id}-pay`} aria-label="Amount to pay" type="number" inputMode="decimal" min="0" step="any" value={amount} placeholder="0.00" onChange={(event) => setAmount(event.target.value)} />}
        <span className="token" title={receive ? tokenB?.name : tokenA?.name}>{receive ? receiveSymbol : paySymbol}</span>
      </div>
    </div>
  );

  if (!canShowSwap(tokenA?.id, tokenB?.id, prepared)) return null;

  return (
    <div ref={wrapRef} data-chart-ui data-snapshot-exclude="true" className="chart-swap"
      style={{ right: axisWidth + 12, maxWidth: `calc(100% - ${axisWidth + 24}px)` }}
      onPointerMove={(event) => event.stopPropagation()} onDoubleClick={(event) => event.stopPropagation()}>
      <Button key={pairKey} variant="ghost" className="toggle-btn swap-ready" aria-expanded={open} aria-controls={id} onClick={() => setOpen((value) => !value)}>
        Swap <span className="arrow" aria-hidden="true">▲</span>
      </Button>
      {open ? (
        <section id={id} aria-label="Blinks swap" className="card" style={{ "--swap-axis-width": `${axisWidth}px` } as CSSProperties}>
          <div className="card-head">
            <div className="mode-switch" role="group" aria-label="Swap mode">
              {(["drag", "standard"] as const).map((value) => (
                <Button key={value} variant="ghost" aria-pressed={mode === value} onClick={() => { setMode(value); resetDrag(); }}>
                  {value === "drag" ? "Drag-N-Swap" : "Standard"}
                </Button>
              ))}
            </div>
          </div>
          <div className="mode-body">
            {fields(false)}
            {mode === "drag" ? (
              <div className={`coin-row${drag ? " active" : ""}`}>
                <div className={`coin-slot pos-left${drag ? " dragging" : ""}`} style={{ transform: drag ? `translate(${drag.x}px, ${drag.y}px)` : undefined }}>
                  <Button ref={coinRef} variant="ghost" className="coin" data-token="A" aria-label={`Swap ${paySymbol} for ${receiveSymbol}`} title="Drag onto the other coin to swap"
                    onPointerDown={(event) => {
                      if (event.button !== 0) return;
                      if (!valid) { toast.info(currentBlink?.error || (currentBlink?.actionUrl ? "Enter an amount to pay first" : "Preparing Blink…")); return; }
                      dragStart.current = { x: event.clientX, y: event.clientY };
                      event.currentTarget.setPointerCapture(event.pointerId);
                      setDrag({ x: 0, y: 0 });
                    }}
                    onPointerMove={(event) => {
                      const start = dragStart.current;
                      if (!start) return;
                      const x = event.clientX - start.x;
                      const y = event.clientY - start.y;
                      setDrag({ x, y });
                      const target = targetRef.current?.getBoundingClientRect();
                      const coin = coinRef.current?.getBoundingClientRect();
                      if (target && coin) {
                        const currentX = coin.left + coin.width / 2 + x - (drag?.x ?? 0);
                        const currentY = coin.top + coin.height / 2 + y - (drag?.y ?? 0);
                        setOverTarget(Math.hypot(currentX - target.left - target.width / 2, currentY - target.top - target.height / 2) < target.width / 2 * 1.1);
                      }
                    }}
                    onPointerUp={() => { if (overTarget) requestSwap(); resetDrag(); }} onPointerCancel={resetDrag}
                    onClick={(event) => { if (event.detail === 0) requestSwap(); }}>
                    {tokenA?.image ? <img src={tokenA.image} alt="" draggable={false} /> : <span>$</span>}
                  </Button>
                  <div className="coin-name" title={paySymbol}>{paySymbol}</div>
                </div>
                <div className="drag-hint" aria-hidden="true">
                  <svg className="hand-icon" viewBox="260 100 610 990" fill="none" strokeLinecap="round" strokeLinejoin="round">
                    <path className="loop" d="M339 376 A150 150 0 1 1 551 376" strokeWidth="34" />
                    <g className="hand" strokeWidth="32">
                      <path d="M390 775 V325 A60 60 0 0 1 510 325 V545" />
                      <path d="M510 520 A60 60 0 0 1 630 520 V575" />
                      <path d="M630 550 A60 60 0 0 1 750 550 V590" />
                      <path d="M750 590 A50 50 0 0 1 850 590 V915 A150 150 0 0 1 700 1065 H510 Q470 1065 440 1045 Q340 970 280 840 Q255 790 290 730 Q330 665 390 595" />
                    </g>
                    <g className="knuckle"><circle cx="510" cy="600" r="17" /><circle cx="510" cy="660" r="17" /><circle cx="630" cy="630" r="17" /><circle cx="750" cy="645" r="17" /></g>
                  </svg>
                  <div className="trail" /><span className="txt">Drag to swap</span>
                </div>
                <div className="coin-slot pos-right">
                  <div ref={targetRef} className={`coin${overTarget ? " target" : ""}`} data-token="B">
                    {tokenB?.image ? <img src={tokenB.image} alt="" draggable={false} /> : <span>$</span>}
                  </div>
                  <div className="coin-name" title={receiveSymbol}>{receiveSymbol}</div>
                </div>
              </div>
            ) : null}
            {fields(true)}
            <div aria-live="polite">
              {!currentBlink ? <p className="text-xs text-muted-foreground">Preparing Blink…</p> : currentBlink.error ? <div className="flex items-center justify-between gap-2"><p className="text-xs text-destructive">{currentBlink.error}</p><Button variant="ghost" size="sm" onClick={() => setRetry(value => value + 1)}>Retry</Button></div> : currentQuote?.error ? <p className="text-xs text-muted-foreground">{currentQuote.error}</p> : null}
            </div>
            {mode === "standard" ? <div className="actions"><Button variant="ghost" className="btn-start" disabled={!valid} onClick={requestSwap}><span className="grad-text">Start Swap</span><sup className="blink-tag grad-text">ᴮᴸᴵᴺᴷ</sup></Button></div> : null}
          </div>
        </section>
      ) : null}
    </div>
  );
}
