import { useEffect, useState } from "react";

// 50 tickers: a mix of crypto, stocks and commodities.
const TOKENS = [
  "BTC", "ETH", "SOL", "XRP", "BNB", "DOGE", "ADA", "AVAX", "LINK", "SUI",
  "HYPE", "TON", "DOT", "LTC", "UNI", "AAVE", "NEAR", "PEPE", "WIF", "BONK",
  "TSLA", "NVDA", "AAPL", "MSFT", "AMZN", "GOOGL", "META", "AMD", "NFLX", "COIN",
  "MSTR", "PLTR", "HOOD", "INTC", "DIS", "NKE", "JPM", "SPY", "QQQ", "UBER",
  "GOLD", "SILVER", "OIL", "BRENT", "GAS", "COPPER", "PLAT", "WHEAT", "CORN", "COFFEE",
] as const;

const INDICATORS = [
  // Short names so the longest line still fits on one row.
  "EMA", "SMA", "Bollinger", "Supertrend", "USD Anchor", "VWAP",
  "S/R Levels", "Fibonacci", "RSI", "MACD", "ADX",
] as const;

type Line = { a: string; b: string; indicator: string; buy: boolean };

// Shown on first paint so the server and the browser render the same text.
const FIRST: Line = { a: "NVDA", b: "SOL", indicator: "Supertrend", buy: true };

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]!;
}

// Picks a different ticker from both the one shown and the other side of the pair.
function nextToken(current: string, other: string): string {
  let t: string = pick(TOKENS);
  while (t === current || t === other) t = pick(TOKENS);
  return t;
}

// Calls `tick` again and again, waiting a new random time between min and max each round.
function irregular(tick: () => void, min: number, max: number): () => void {
  let id: ReturnType<typeof setTimeout>;
  const run = () => {
    id = setTimeout(() => {
      tick();
      run();
    }, min + Math.random() * (max - min));
  };
  run();
  return () => clearTimeout(id);
}

export function HomeRotator() {
  const [line, setLine] = useState<Line>(FIRST);
  const [playing, setPlaying] = useState(false);

  // Decided after mount: the server cannot read the visitor's motion setting.
  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  // Each side of the pair runs on its own irregular clock, so they change at different moments.
  useEffect(() => {
    if (!playing) return;
    const stops = [
      irregular(() => setLine((l) => ({ ...l, a: nextToken(l.a, l.b) })), 1100, 2900),
      irregular(() => setLine((l) => ({ ...l, b: nextToken(l.b, l.a) })), 1900, 4300),
      irregular(
        () => setLine((l) => ({ ...l, indicator: pick(INDICATORS), buy: Math.random() < 0.5 })),
        2600,
        2600,
      ),
    ];
    return () => stops.forEach((stop) => stop());
  }, [playing]);

  return (
    <span className="tv-rotator" data-testid="home-rotator">
      Rotate when <b className="tk">{line.indicator}</b> on <b className="tk">${line.a}</b>
      <span className="sl">/</span>
      <b className="tk">${line.b}</b> flashes{" "}
      <b className={line.buy ? "upc" : "dn"}>{line.buy ? "Buy" : "Sell"}</b>.
    </span>
  );
}
