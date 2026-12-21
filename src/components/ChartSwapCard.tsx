import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { toast } from "sonner";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Token } from "@/lib/market";
import { useServerFn } from "@tanstack/react-start";
import { getSwapBlink, getSwapQuote } from "@/lib/swap-blink.functions";
import { blinkUrl } from "@/lib/swap-blink";
import { track } from "@/lib/track";
import { canShowSwap, type PreparedSwap } from "@/lib/swap-visibility";
import { SWAP_ROUTES, routeAmounts, routesFor, selectRoute, sortRoutes, type SwapFamily, type SwapRouteId, type SwapRoute } from "@/lib/swap-routes";
import { evmChain } from "@/lib/swap-evm";
import { swapMarketEstimate } from "@/lib/swap-market-estimate";
import { getHyperliquidTrade } from "@/lib/hyperliquid-trade.functions";
import { compactUsd, fundingText, marketBadge, priceUsd, signedPct, type TradeLink } from "@/lib/hyperliquid-trade";
import { watchSolanaWallets, type SolanaWallet } from "@/lib/solana-wallet";
import jupiterLogo from "@/assets/swap-jupiter.png.asset.json";
import raydiumLogo from "@/assets/swap-raydium.png.asset.json";
import uniswapLogo from "@/assets/swap-uniswap.png.asset.json";
import oneinchLogo from "@/assets/swap-1inch.png.asset.json";
import hyperliquidLogo from "@/assets/swap-hyperliquid.jpg.asset.json";
import solanaMark from "@/assets/solana-mark.svg";

const LOGOS: Record<SwapRouteId, string | null> = { blink: null, jupiter: jupiterLogo.url, raydium: raydiumLogo.url, uniswap: uniswapLogo.url, oneinch: oneinchLogo.url };
const WalletGlyph = () => (
  <svg className="logo" viewBox="0 0 30 30" aria-hidden="true">
    <circle cx="15" cy="15" r="15" fill="var(--surface-2)" />
    <rect x="7" y="9.5" width="16" height="12" rx="2.5" fill="none" stroke="var(--accent)" strokeWidth="1.6" />
    <path d="M18 15.5h5" stroke="var(--accent)" strokeWidth="1.6" strokeLinecap="round" /><circle cx="19.5" cy="15.5" r=".9" fill="var(--accent)" />
  </svg>
);

/**
 * Chart swap card. DEX quotes use exact mints; EVM market estimates use asset USD prices, never chart ratios or route ranking.
 * The Blink opens an external client; wallet detection is display-only and never connects or signs here.
 * Solana pairs use Blink, Jupiter and Raydium; pairs sharing an EVM chain use Uniswap and 1inch, which quote on their own site.
 * The Trade button opens Token A's Hyperliquid spot or perp market, a separate flow from swapping A for B.
 */
export function ChartSwapCard({ tokenA, tokenB, priceScaleWidth }: {
  tokenA: Token | null | undefined;
  tokenB: Token | null | undefined;
  priceScaleWidth: () => number;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (open) track("swap_opened"); }, [open]);
  const [mode, setMode] = useState<"drag" | "standard">("drag");
  const [amount, setAmount] = useState("");
  const [axisWidth, setAxisWidth] = useState(80);
  const [paneHeight, setPaneHeight] = useState(0);
  const [floatingPosition, setFloatingPosition] = useState({ top: 12, right: 12 });
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [overTarget, setOverTarget] = useState(false);
  const [shake, setShake] = useState(false);
  const [wallets, setWallets] = useState<SolanaWallet[]>([]);
  const [scanned, setScanned] = useState(false);
  const [manualRoute, setManualRoute] = useState<SwapRouteId | null>(null);
  const [phase, setPhase] = useState<"idle" | "pending" | "opened">("idle");
  const [sheet, setSheet] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const targetRef = useRef<HTMLDivElement>(null);
  const coinRef = useRef<HTMLButtonElement>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const sheetOpen = useRef(false);
  const id = useId();
  const loadBlink = useServerFn(getSwapBlink);
  const loadQuote = useServerFn(getSwapQuote);
  const pairKey = JSON.stringify([tokenA?.id, tokenB?.id]);
  const [prepared, setPrepared] = useState<PreparedSwap | null>(null);
  const [quote, setQuote] = useState<{ key: string; jupiter: string | null; raydium: string | null; loading: boolean; error: string | null } | null>(null);
  const [retry, setRetry] = useState(0);
  const currentBlink = prepared?.pair === pairKey ? prepared : null;
  const validAmount = /^\d+(\.\d+)?$/.test(amount) && Number.isFinite(Number(amount)) && Number(amount) > 0;
  const valid = Boolean(currentBlink?.inputMint && currentBlink.outputMint && validAmount);
  const quoteKey = JSON.stringify([pairKey, amount]);
  const currentQuote = quote?.key === quoteKey ? quote : null;
  const amounts = routeAmounts(currentQuote && !currentQuote.loading ? currentQuote : null);
  const wallet = wallets[0] ?? null;
  const network = currentBlink?.network ?? "solana";
  const family: SwapFamily = network === "solana" ? "solana" : "evm";
  const chain = evmChain(network);
  const pick = selectRoute(amounts, Boolean(currentBlink?.actionUrl), manualRoute, family);
  const route: SwapRoute = SWAP_ROUTES.find((entry) => entry.id === pick.selected) ?? { id: "jupiter", name: "Jupiter", kind: "dex", family: "solana" };
  const quoted = Boolean(currentQuote && !currentQuote.loading && !currentQuote.error);
  // Cheapest first: the route paying out the most leads; EVM routes quote on their own site, so they keep their listed order.
  const routes = sortRoutes(routesFor(family), amounts);
  const estimate = (routeId: SwapRouteId) => !validAmount || family === "evm" ? "—" : !currentQuote || currentQuote.loading ? "…" : amounts[routeId] ?? "—";
  const marketEstimate = family === "evm" ? swapMarketEstimate(amount, tokenA?.price, tokenB?.price) : null;
  const indicative = marketEstimate !== null;
  const receiveAmount = indicative
    ? `≈ ${new Intl.NumberFormat("en-US", { maximumSignificantDigits: 6, useGrouping: false }).format(marketEstimate)}*`
    : estimate(route.id);
  const [tradeLinks, setTradeLinks] = useState<TradeLink[]>([]);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [tradeKind, setTradeKind] = useState<TradeLink["kind"]>("perp");
  const loadTrade = useServerFn(getHyperliquidTrade);
  const locked = phase !== "idle";

  useEffect(() => {
    if (!tokenA || !tokenB || tokenA.id === tokenB.id || tokenA.id.startsWith("hl:") || tokenB.id.startsWith("hl:")) return;
    let cancelled = false;
    setPrepared(null);
    void loadBlink({ data: { tokenA: tokenA.id, tokenB: tokenB.id } }).then((result) => {
      if (!cancelled) setPrepared({ pair: pairKey, ...result });
    }).catch(() => {
      if (!cancelled) setPrepared({ pair: pairKey, actionUrl: null, inputMint: null, outputMint: null, error: "Couldn't prepare this swap. Please retry." });
    });
    return () => { cancelled = true; };
  }, [tokenA?.id, tokenB?.id, pairKey, retry, loadBlink]);

  useEffect(() => {
    setTradeLinks([]);
    setTradeOpen(false);
    setTradeKind("perp");
    if (!tokenA) return;
    let cancelled = false;
    void loadTrade({ data: { id: tokenA.id, symbol: tokenA.symbol, price: tokenA.price != null && tokenA.price > 0 ? tokenA.price : null } })
      .then((result) => { if (!cancelled) setTradeLinks(result.links); })
      .catch(() => undefined);
    return () => { cancelled = true; };
    // The price only verifies the match when the asset is chosen; later ticks must not refetch.
  }, [tokenA?.id, loadTrade]);

  useEffect(() => { setOpen(false); setAmount(""); setQuote(null); setManualRoute(null); setPhase("idle"); setSheet(false); resetDrag(); }, [pairKey]);
  useEffect(() => { sheetOpen.current = sheet; }, [sheet]);

  // Wallets announce themselves through the Wallet Standard; the scan is "done" shortly after the page asks.
  useEffect(() => {
    const stop = watchSolanaWallets(setWallets);
    const timer = window.setTimeout(() => setScanned(true), 600);
    return () => { stop(); window.clearTimeout(timer); };
  }, []);

  useEffect(() => {
    const inputMint = currentBlink?.inputMint;
    const outputMint = currentBlink?.outputMint;
    if (!open || !validAmount || !inputMint || !outputMint || family !== "solana") {
      setQuote(null);
      return;
    }
    let cancelled = false;
    const key = quoteKey;
    setQuote({ key, jupiter: null, raydium: null, loading: true, error: null });
    const timer = window.setTimeout(() => {
      void loadQuote({ data: { inputMint, outputMint, amount } }).then((result) => {
        if (!cancelled) setQuote({ key, jupiter: result.outputAmount, raydium: result.raydiumAmount, error: result.error, loading: false });
      }).catch(() => {
        if (!cancelled) setQuote({ key, jupiter: null, raydium: null, loading: false, error: "Live estimate unavailable. You can still swap; the route quotes again when it opens." });
      });
    }, 350);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [open, amount, validAmount, quoteKey, currentBlink?.inputMint, currentBlink?.outputMint, family, loadQuote]);

  useEffect(() => {
    const measure = () => {
      setAxisWidth(priceScaleWidth() || 80);
      // On cramped panes float within the viewport instead of clipping the gesture or shrinking touch targets.
      setPaneHeight(wrapRef.current?.parentElement?.clientHeight ?? 0);
      const pane = wrapRef.current?.parentElement?.getBoundingClientRect();
      const card = cardRef.current?.getBoundingClientRect();
      if (pane && card) {
        setFloatingPosition({
          top: Math.max(12, Math.min(pane.top + 60, window.innerHeight - card.height - 12)),
          right: window.innerWidth <= 480 ? 12 : Math.max(12, window.innerWidth - pane.right + (priceScaleWidth() || 80) + 12),
        });
      }
    };
    measure();
    // The axis can change width after a price update, without a container resize.
    const timer = window.setInterval(measure, 250);
    return () => window.clearInterval(timer);
  }, [priceScaleWidth]);

  useEffect(() => {
    if (!open && !tradeOpen) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !wrapRef.current?.contains(event.target)) { setOpen(false); setTradeOpen(false); }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (sheetOpen.current) { setSheet(false); setPhase("idle"); } else { setOpen(false); setTradeOpen(false); }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open, tradeOpen]);

  const resetDrag = () => {
    dragStart.current = null;
    setDrag(null);
    setOverTarget(false);
  };
  const cancelSwap = () => { setSheet(false); setPhase("idle"); toast.info("Swap cancelled"); };
  const openDex = () => {
    const { inputMint, outputMint } = currentBlink ?? {};
    const href = inputMint && outputMint ? route.link?.(inputMint, outputMint, { chain: network, amount }) : null;
    if (!href) return;
    // Synchronous user gesture: the wallet connects and signs on the DEX, not in this app.
    const link = document.createElement("a");
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.click();
    setSheet(false);
    setPhase("idle");
    toast.info(`${route.name} opened in a new tab. Finish the swap there.`);
  };
  const requestSwap = () => {
    const { inputMint, outputMint } = currentBlink ?? {};
    if (!valid || locked || !inputMint || !outputMint) return;
    track("swap_started", { route: route.kind });
    setPhase("pending");
    if (route.kind === "dex") { setSheet(true); return; }
    if (!currentBlink?.actionUrl) { setPhase("idle"); return; }
    const action = new URL(currentBlink.actionUrl);
    action.searchParams.set("amount", amount);
    // User gesture only: external Blink client handles connection and approval, never TrenchView.
    const link = document.createElement("a");
    link.href = blinkUrl(action.toString());
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.click();
    setPhase("opened");
    toast.info("Blink opened. Review and approve the swap there.");
    window.setTimeout(() => setPhase((current) => current === "opened" ? "idle" : current), 1800);
  };
  const symbol = (token: Token | null | undefined, fallback: string) => token?.symbol ?? fallback;
  const paySymbol = symbol(tokenA, "Token A");
  const receiveSymbol = symbol(tokenB, "Token B");
  const fields = (receive: boolean) => (
    <div className="section">
      <label htmlFor={`${id}-${receive ? "receive" : "pay"}`} className="label">
        You {receive ? "Receive" : "Pay"} <span className="amt">{receive ? receiveAmount : amount || "0"}</span> of {receive ? receiveSymbol : paySymbol}
        {receive && indicative ? <span className="market-est-label" title="Indicative conversion using USD market prices, not a DEX quote">market est.</span> : null}
      </label>
      <div className={`field${receive ? " readonly" : ""}`}>
        {receive ? <input id={`${id}-receive`} aria-label="Estimated amount to receive" value={receiveAmount} readOnly tabIndex={-1} /> :
          <input id={`${id}-pay`} aria-label="Amount to pay" type="number" inputMode="decimal" min="0" step="any" value={amount} placeholder="0.00" disabled={locked} onChange={(event) => setAmount(event.target.value)} />}
        <span className="token" title={receive ? tokenB?.name : tokenA?.name}>{receive ? receiveSymbol : paySymbol}</span>
      </div>
    </div>
  );

  const showSwap = canShowSwap(tokenA?.id, tokenB?.id, prepared);
  if (!showSwap && !tradeLinks.length) return null;

  const swapped = locked && mode === "drag";
  const pendingLabel = route.kind === "wallet" ? "Pending…" : `Pending · ${route.name}`;
  const routeNote = route.kind === "wallet"
    ? "Opens Blink externally. Review and approve in your wallet."
    : chain
      ? `${indicative ? "* Market estimate only. " : ""}Check ${route.name} for the actual quote, including slippage, liquidity & gas.`
      : `Opens ${route.name} in a new tab with ${paySymbol} → ${receiveSymbol} selected. Enter the amount there.`;
  const tradeName = tokenA?.symbol.toUpperCase() ?? "Token A";
  // One market at a time keeps the menu short; the perp leads when both exist.
  const trade = tradeLinks.find((link) => link.kind === tradeKind) ?? tradeLinks.find((link) => link.kind === "perp") ?? tradeLinks[0];
  const tradeRate = trade?.stats?.funding ?? null;
  const tradeFunding = tradeRate != null ? fundingText(tradeRate) : null;
  const tradeTone = tradeRate != null && tradeRate > 0 ? "up" : tradeRate != null && tradeRate < 0 ? "down" : undefined;
  const tradeVolume = trade?.stats?.volumeUsd ?? trade?.volumeUsd ?? null;

  return (
    <div ref={wrapRef} data-chart-ui data-snapshot-exclude="true" className="chart-swap"
      style={{ right: axisWidth + 12, maxWidth: `calc(100% - ${axisWidth + 24}px)` }}
      onPointerMove={(event) => event.stopPropagation()} onDoubleClick={(event) => event.stopPropagation()}>
      <div className="swap-buttons">
        {tradeLinks.length ? (
          <Button variant="ghost" className="toggle-btn" aria-expanded={tradeOpen} aria-controls={`${id}-trade`} title={`Trade ${tradeName} on Hyperliquid`} onClick={() => { setTradeOpen((value) => !value); setOpen(false); }}>
            Trade <span className="arrow" aria-hidden="true">▲</span>
          </Button>
        ) : null}
        {showSwap ? (
          <button type="button" className={`tv-swap${family === "solana" ? " swap-ready" : ""}`} aria-expanded={open} aria-controls={id} onClick={() => { setOpen((value) => !value); setTradeOpen(false); }}>
            <span className="tv-swap__spill" aria-hidden="true" />
            <span className="tv-swap__light" aria-hidden="true" />
            <span className="tv-swap__edge" aria-hidden="true" />
            <img className="tv-swap__mark" src={solanaMark} alt="" width={13} height={13} />
            <span className="tv-swap__label">Swap</span>
          </button>
        ) : null}
      </div>
      {tradeOpen && trade ? (
        <section id={`${id}-trade`} aria-label={`Trade ${tradeName} on Hyperliquid`} className="trade-menu">
          <div className="trade-head">
            <img className="logo" src={hyperliquidLogo.url} alt="" width={22} height={22} />
            <span className="title">Trade {tradeName} on Hyperliquid</span>
          </div>
          {tradeLinks.length > 1 ? (
            <div className="trade-tabs" role="group" aria-label="Market">
              {tradeLinks.map((link) => (
                <Button variant="ghost" key={link.kind} type="button" className="trade-tab" aria-pressed={link.kind === trade.kind} onClick={() => setTradeKind(link.kind)}>
                  {link.kind === "spot" ? "Spot" : "Long / Short"}
                </Button>
              ))}
            </div>
          ) : null}
          <div className="trade-market">
            <div className="trade-id">
              <span className="pair" title={trade.label}>{trade.label}</span>
              <span className="kind">{marketBadge(trade)}</span>
            </div>
            <div className="trade-price">
              <span className="px" title="Hyperliquid mark price">{priceUsd(trade.price)}</span>
              {trade.change != null ? <span className={`chg${trade.change > 0 ? " up" : trade.change < 0 ? " down" : ""}`} title="24h change">{signedPct(trade.change)}</span> : null}
            </div>
          </div>
          <dl className="trade-stats" aria-label={`${trade.label} details`}>
            {tradeFunding ? (
              <>
                <div title="Paid every hour. Positive: longs pay shorts; negative: shorts pay longs."><dt>Funding 1h</dt><dd className={tradeTone}>{tradeFunding.hourly}</dd></div>
                <div title="The hourly funding rate held for a year."><dt>Funding APR</dt><dd className={tradeTone}>{tradeFunding.apr}</dd></div>
              </>
            ) : null}
            {trade.stats?.premium != null ? <div title="How far the perp trades above (+) or below (−) its oracle price."><dt>Premium</dt><dd>{signedPct(trade.stats.premium * 100, 3)}</dd></div> : null}
            {trade.stats?.maxLeverage ? <div><dt>Max leverage</dt><dd>{trade.stats.maxLeverage}×</dd></div> : null}
            {trade.stats?.openInterestUsd != null ? <div><dt>Open interest</dt><dd>{compactUsd(trade.stats.openInterestUsd)}</dd></div> : null}
            {tradeVolume != null ? <div><dt>24h volume</dt><dd>{compactUsd(tradeVolume)}</dd></div> : null}
          </dl>
          <a className="hl-open" href={trade.url} target="_blank" rel="noopener noreferrer" onClick={() => { track("trade_link_opened"); setTradeOpen(false); }}>
            Open Hyperliquid <span aria-hidden="true">↗</span>
          </a>
        </section>
      ) : null}
      {open && showSwap ? (
        <section ref={cardRef} id={id} aria-label="Swap" className={`card${paneHeight > 0 && paneHeight < 640 ? " compact" : ""}${paneHeight > 0 && paneHeight < 470 ? " floating" : ""}`} style={{ "--swap-axis-width": `${axisWidth}px`, "--swap-screen-top": `${floatingPosition.top}px`, "--swap-screen-right": `${floatingPosition.right}px` } as CSSProperties}>
          <div className="card-head">
            <Button variant="ghost" className="close-swap" aria-label="Close swap" title="Close swap" onClick={() => setOpen(false)}><X size={14} /></Button>
            <div className="mode-switch" role="group" aria-label="Swap mode">
              {(["drag", "standard"] as const).map((value) => (
                <Button key={value} variant="ghost" aria-pressed={mode === value} disabled={locked} onClick={() => { setMode(value); resetDrag(); }}>
                  {value === "drag" ? "Drag-N-Swap" : "Standard"}
                </Button>
              ))}
            </div>
          </div>
          {fields(false)}
          {fields(true)}
          <div aria-live="polite">
            {!currentBlink ? <p className="routes-note">Preparing swap…</p> : currentBlink.error ? <div className="flex items-center justify-between gap-2"><p className="text-xs text-destructive">{currentBlink.error}</p><Button variant="ghost" size="sm" onClick={() => setRetry(value => value + 1)}>Retry</Button></div> : currentQuote?.error ? <p className="routes-note">{currentQuote.error}</p> : null}
          </div>

          <div className="routes">
            <div className="routes-head">
              <span className="title">Swap via</span>
              <span className="status">
                {family === "evm" ? (chain?.label ?? "") : pick.manual ? <>Manual · <Button variant="ghost" disabled={locked} onClick={() => setManualRoute(null)}>use best rate</Button></> : quoted ? "Auto · cheapest first" : "Auto · best rate"}
              </span>
            </div>
            <div className="route-list" role="group" aria-label="Swap route" style={{ gridTemplateColumns: `repeat(${routes.length}, minmax(0, 1fr))` }}>
              {routes.map((entry) => {
                const isWallet = entry.kind === "wallet";
                const logo = isWallet ? wallet?.icon ?? null : LOGOS[entry.id];
                const unavailable = (isWallet && !currentBlink?.actionUrl) || (quoted && amounts[entry.id] === null);
                return (
                  <Button variant="ghost" key={entry.id} type="button" className={`route${quoted && entry.id === pick.best ? " best" : ""}`} aria-pressed={entry.id === pick.selected}
                    disabled={unavailable || locked} title={isWallet ? (wallet ? `Blink — ${wallet.name} detected; opens externally` : "Open Blink and choose your wallet there") : `Swap on ${entry.name}`}
                    onClick={() => setManualRoute(entry.id)}>
                    <span className="badge">Best rate</span>
                    {logo ? <img className="logo" src={logo} alt="" width={30} height={30} /> : <WalletGlyph />}
                    <span className="meta">
                      <span className="name">{entry.name}</span>
                      {isWallet ? <span className="wallet-name">{wallet ? wallet.name : scanned ? "Choose wallet" : "Detecting…"}</span> : null}
                      <span className="fee" title={amounts[entry.id] ? `Estimated ${receiveSymbol} received` : undefined}>
                        {family === "evm" ? "Rate on site" : !validAmount ? "—" : !currentQuote || currentQuote.loading ? "…" : amounts[entry.id] ? `≈ ${amounts[entry.id]}` : quoted ? "No route" : "—"}
                      </span>
                    </span>
                  </Button>
                );
              })}
            </div>
            <p className="routes-note">{routeNote}</p>
          </div>

          {mode === "drag" ? (
            <div className="drag-section">
              <div className="routes-head">
                <span className="title">Drag-n-Swap</span>
                <span className="status">drag {paySymbol} onto {receiveSymbol}</span>
              </div>
              <div className={`coin-row${drag ? " active" : ""}${locked ? " locked" : ""}`}>
                <div className={`coin-slot ${swapped ? "pos-right" : "pos-left"}${drag ? " dragging" : ""}`} style={{ transform: drag ? `translate(${drag.x}px, ${drag.y}px)` : undefined }}>
                  <Button ref={coinRef} variant="ghost" className={`coin${shake ? " shake" : ""}`} data-token="A" aria-label={`Swap ${paySymbol} for ${receiveSymbol}`} title="Drag onto the other coin to swap"
                    disabled={locked} onAnimationEnd={() => setShake(false)}
                    onPointerDown={(event) => {
                      if (event.button !== 0 || locked) return;
                      if (!valid) { setShake(true); toast.info(currentBlink?.error || (currentBlink ? "Enter an amount to pay first" : "Preparing swap…")); return; }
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
                    onPointerUp={() => { const hit = overTarget; resetDrag(); if (hit) requestSwap(); }} onPointerCancel={resetDrag}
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
                <div className={`coin-slot ${swapped ? "pos-left" : "pos-right"}`}>
                  <div ref={targetRef} className={`coin${overTarget ? " target" : ""}${phase === "pending" ? " pending" : ""}`} data-token="B">
                    {tokenB?.image ? <img src={tokenB.image} alt="" draggable={false} /> : <span>$</span>}
                  </div>
                  <div className={`coin-name${phase === "pending" ? " pending" : ""}`} title={receiveSymbol} aria-live="polite">
                    {phase === "pending" ? pendingLabel : phase === "opened" ? "Opened" : receiveSymbol}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="actions">
              <Button variant="ghost" className={`btn-start${family === "evm" ? " neutral" : ""}`} disabled={!valid || locked} onClick={requestSwap}>
                <span className="grad-text">{phase === "pending" ? "Pending…" : phase === "opened" ? "Opened" : "Start Swap"}</span>
                <sup className="route-tag">{route.name}</sup>
              </Button>
            </div>
          )}
        </section>
      ) : null}
      {sheet && route.kind === "dex" ? (
        <div className="wallet-overlay" onPointerDown={(event) => { if (event.target === event.currentTarget) cancelSwap(); }}>
          <div className="wallet" role="dialog" aria-modal="true" aria-labelledby={`${id}-sheet`}>
            <div className="wallet-head"><h3 id={`${id}-sheet`}>Continue on {route.name}</h3></div>
            <p className="wallet-sub">{route.name} opens with this pair selected. Connect your wallet there, enter the amount and confirm.</p>
            <div className="wallet-rows">
              <div className="wallet-row"><span className="k">You pay</span><span className="v out">−{amount} {paySymbol}</span></div>
              <div className="wallet-row"><span className="k">{indicative ? "Market est." : "You receive"}</span><span className="v in">{indicative ? `${receiveAmount} ${receiveSymbol}` : amounts[route.id] ? `≈ ${amounts[route.id]} ${receiveSymbol}` : `${receiveSymbol}, quoted on ${route.name}`}</span></div>
              <div className="wallet-row"><span className="k">Route</span><span className="v route-v">{route.name}</span></div>
              <div className="wallet-row"><span className="k">Network</span><span className="v">{chain?.label ?? "Solana"}</span></div>
            </div>
            {indicative ? <p className="routes-note">* Market estimate only. {route.name} confirms the actual quote with slippage, liquidity & gas.</p> : null}
            <div className="wallet-actions">
              <Button variant="ghost" type="button" className="btn-reject" onClick={cancelSwap}>Cancel</Button>
              <Button variant="ghost" type="button" className="btn-approve" onClick={openDex}>Open {route.name}</Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
