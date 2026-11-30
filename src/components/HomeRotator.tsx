import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";

// 50 tickers: a mix of crypto, stocks and commodities.
const TOKENS = [
  "BTC", "ETH", "SOL", "XRP", "BNB", "DOGE", "ADA", "AVAX", "LINK", "SUI",
  "HYPE", "TON", "DOT", "LTC", "UNI", "AAVE", "NEAR", "PEPE", "WIF", "BONK",
  "TSLA", "NVDA", "AAPL", "MSFT", "AMZN", "GOOGL", "META", "AMD", "NFLX", "COIN",
  "MSTR", "PLTR", "HOOD", "INTC", "DIS", "NKE", "JPM", "SPY", "QQQ", "UBER",
  "GOLD", "SILVER", "OIL", "BRENT", "NATGAS", "COPPER", "PLATINUM", "WHEAT", "CORN", "COFFEE",
] as const;

const INDICATORS = [
  "EMA", "SMA", "Bollinger Bands", "Supertrend", "USD Anchor", "VWAP Bands",
  "Support & Resistance", "Auto Fibonacci", "RSI", "MACD", "ADX",
] as const;

type Line = { a: string; b: string; indicator: string; buy: boolean };

// Shown on first paint so the server and the browser render the same text.
const FIRST: Line = { a: "NVDA", b: "SOL", indicator: "Supertrend", buy: true };

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]!;
}

function randomLine(): Line {
  const a = pick(TOKENS);
  let b = pick(TOKENS);
  while (b === a) b = pick(TOKENS);
  return { a, b, indicator: pick(INDICATORS), buy: Math.random() < 0.5 };
}

export function HomeRotator() {
  const [line, setLine] = useState<Line>(FIRST);
  const [playing, setPlaying] = useState(false);

  // Decided after mount: the server cannot read the visitor's motion setting.
  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setLine(randomLine()), 2600);
    return () => clearInterval(id);
  }, [playing]);

  return (
    <span className="tv-rotator">
      <span data-testid="home-rotator">
        Trade <b className="tk">${line.a}</b>
        <span className="sl">/</span>
        <b className="tk">${line.b}</b> with <b className="tk">{line.indicator}</b> says{" "}
        <b className={line.buy ? "upc" : "dn"}>{line.buy ? "Buy" : "Sell"}</b>
      </span>
      <button
        type="button"
        className="tv-rotator-btn"
        onClick={() => setPlaying((p) => !p)}
        aria-label={playing ? "Pause rotating text" : "Play rotating text"}
      >
        {playing ? <Pause size={11} aria-hidden /> : <Play size={11} aria-hidden />}
      </button>
    </span>
  );
}
