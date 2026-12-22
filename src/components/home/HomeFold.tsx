import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import desktopLogo from "@/assets/trenchview-logo-desktop.svg.asset.json";
import type { FoldControl } from "./home-fold-script.js";

// The landing page below the hero: scroll story with the sticky rotation chart, feature cards and final CTA.
// Markup and class names follow the owner's design file; home-fold-script.js drives everything that moves.
export function HomeFold({ appHref }: { appHref: string }) {
  const root = useRef<HTMLDivElement>(null);
  const control = useRef<FoldControl | null>(null);
  const wantsPlay = useRef(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    let gone = false;
    // Decided after mount: the server cannot read the visitor's motion setting.
    wantsPlay.current = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setPlaying(wantsPlay.current);
    void import("./home-fold-script.js").then((script) => {
      if (gone || !root.current) return;
      control.current = script.startFold(root.current, wantsPlay.current);
    });
    return () => {
      gone = true;
      control.current?.stop();
      control.current = null;
    };
  }, []);

  const toggle = () => {
    wantsPlay.current = !wantsPlay.current;
    control.current?.setPlaying(wantsPlay.current);
    setPlaying(wantsPlay.current);
  };

  return (
    <div className="tv-fold" ref={root}>
      <div className="wrap story" id="story">
        <div className="beats">
          <div className="beat">
            <h2>
              Most people just trade <span className="btc">BTC</span>/
              <span className="hl">USD</span>.
            </h2>
          </div>

          <div className="beat">
            <div>
              <h2>
                But they miss
                <br />
                <span className="pair">
                  <span className="slot" id="slotL">
                    <img className="ico" alt="" />
                    <span className="t"></span>
                  </span>
                  /
                  <span className="slot" id="slotR">
                    <img className="ico" alt="" />
                    <span className="t"></span>
                  </span>
                </span>
              </h2>
              <div className="rot-row">
                <span className="rot-cat" id="rotCat" />
                <button type="button" className="rot-toggle" onClick={toggle}>
                  {playing ? "Pause" : "Play"}
                </button>
              </div>
            </div>
          </div>

          <div className="beat">
            <h2>
              Only a chart can reveal <span className="hl">mean reversion</span>{" "}
              <span className="dim">hidden in plain sight.</span>
            </h2>
          </div>

          <div className="beat">
            <h2 className="long">
              Strategies to find the hidden{" "}
              <span className="ticker" id="ticker">
                24.1%
              </span>{" "}
              are possible when rotating Tokenised Stocks, Commodities and Crypto.{" "}
              <span className="hl">But how?</span>
            </h2>
          </div>

          <div className="beat">
            <h2 className="long">
              <span className="dim">Now, finally, you can</span> Chart, Strategise and Backtest{" "}
              <span className="dim">against</span>{" "}
              <span className="hl" id="pairsCount">
                400,000,000
              </span>{" "}
              pairs.
            </h2>
          </div>

          <div className="beat">
            <div>
              <h2 className="last">
                And know when to rotate,
                <br />
                <span className="nowrap">
                  with{" "}
                  <span className="logo">
                    <img
                      className="tv-logo"
                      src={desktopLogo.url}
                      alt="TrenchView"
                      width={3096}
                      height={471}
                      loading="lazy"
                    />
                  </span>
                </span>
              </h2>
              <div className="story-btns">
                <a className="btn" href="#features">
                  Features ↓
                </a>
                <a className="btn primary" href={appHref}>
                  Discover Trenches
                </a>
              </div>
            </div>
          </div>
        </div>

        <aside className="sticky">
          <div className="panel" id="panel">
            <div className="p-head">
              <div className="pair-title" id="pairTitle">
                $BTC<span className="sl">/</span>$AMZN
              </div>
              <div className="chip" id="setupChip">
                Supertrend + RSI
              </div>
            </div>

            <div className="swap">
              <div className="coin" id="L">
                <div className="disc">
                  <img alt="" />
                </div>
                <div className="amt"></div>
              </div>
              <div className="arrow" id="arrow">
                <div className="dot" id="dot"></div>
              </div>
              <div className="coin" id="R">
                <div className="disc">
                  <img alt="" />
                </div>
                <div className="amt"></div>
              </div>
            </div>

            <div className="chart">
              <svg id="svg" />
            </div>

            <div className="hero-stat">
              <div>
                <div className="k" id="statK">
                  Your stack
                </div>
                <div className="big" id="stack">
                  1.000 <small>BTC</small>
                </div>
              </div>
              <div className="delta none" id="delta">
                +0.0%
              </div>
            </div>
            <div className="dots" id="dots"></div>
          </div>
          <div className="p-note">Illustrative data · not financial advice</div>
        </aside>
      </div>

      <section className="features" id="features">
        <div className="wrap">
          <div className="f-head">
            <h2>Everything you need to rotate</h2>
          </div>
          <div className="f-label">Chart</div>
          <div className="f-grid">
            <article className="card">
              <div className="art">
                <svg viewBox="0 0 220 160">
                  <path className="k" d="M20 30 C90 30 110 80 180 80" />
                  <path className="k" d="M20 50 C90 50 110 80 180 80" />
                  <path className="k" d="M20 110 C90 110 110 80 180 80" />
                  <path className="k" d="M20 130 C90 130 110 80 180 80" />
                  <path className="a" d="M20 80 H180" />
                  <circle className="af" cx="190" cy="80" r="7" />
                  <circle className="k" cx="20" cy="30" r="3" />
                  <circle className="k" cx="20" cy="50" r="3" />
                  <circle className="k" cx="20" cy="110" r="3" />
                  <circle className="k" cx="20" cy="130" r="3" />
                </svg>
              </div>
              <h3>Ratio charts</h3>
              <p>
                Price any asset in any other: crypto, stocks, commodities, RWAs. 20k assets × 20k
                assets = <b>400,000,000 pairs</b>.
              </p>
            </article>
            <article className="card">
              <div className="art">
                <svg viewBox="0 0 220 160">
                  <circle className="k" cx="70" cy="62" r="34" strokeDasharray="4 4" />
                  <path className="k" d="M44 66 q9 -8 18 0 t18 0 t18 0" />
                  <circle className="k" cx="150" cy="62" r="34" strokeDasharray="4 4" />
                  <path className="k" d="M124 66 q9 -8 18 0 t18 0 t18 0" />
                  <path className="a" d="M100 96 L120 28" />
                  <path className="k" d="M20 132 H200" />
                  <g className="k">
                    <path d="M20 126 V138" />
                    <path d="M32 126 V138" />
                    <path d="M44 126 V138" />
                    <path d="M56 126 V138" />
                    <path d="M68 126 V138" />
                    <path d="M80 126 V138" />
                    <path d="M92 126 V138" />
                    <path d="M104 126 V138" />
                    <path d="M116 126 V138" />
                    <path d="M128 126 V138" />
                    <path d="M140 126 V138" />
                    <path d="M152 126 V138" />
                    <path d="M164 126 V138" />
                    <path d="M176 126 V138" />
                    <path d="M188 126 V138" />
                    <path d="M200 126 V138" />
                  </g>
                  <circle className="af" cx="200" cy="132" r="5" />
                </svg>
              </div>
              <h3>
                Tyranno Trenches <span className="beta">Beta</span>
              </h3>
              <p>Chart one LP pool against another, with up to 2 years of history.</p>
            </article>
            <article className="card">
              <div className="art">
                <svg viewBox="0 0 220 160">
                  <rect className="k" x="22" y="90" width="16" height="40" rx="2" />
                  <rect className="k" x="50" y="100" width="16" height="25" rx="2" />
                  <rect className="k" x="78" y="70" width="16" height="45" rx="2" />
                  <rect className="k" x="106" y="55" width="16" height="35" rx="2" />
                  <rect className="k" x="134" y="35" width="16" height="40" rx="2" />
                  <rect className="k" x="162" y="45" width="16" height="22" rx="2" />
                  <path className="a" d="M14 125 C60 128 80 100 114 82 S160 50 192 62" />
                </svg>
              </div>
              <h3>Strategy & backtesting</h3>
              <p>
                Stack Supertrend, RSI, EMA, MACD and ATR stops on any pair, then backtest before you
                rotate.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="features">
        <div className="wrap">
          <div className="f-label">Community</div>
          <div className="f-grid">
            <article className="card">
              <div className="art">
                <svg viewBox="0 0 220 160">
                  <rect className="k" x="58" y="10" width="104" height="52" rx="10" />
                  <path className="k" d="M72 28 H146" />
                  <path className="k" d="M72 42 H122" />
                  <path className="a" d="M110 62 V128" />
                  <path className="k" d="M14 112 H206" opacity=".4" />
                  <rect className="k" x="30" y="92" width="10" height="16" rx="1.5" />
                  <rect className="k" x="50" y="96" width="10" height="12" rx="1.5" />
                  <rect className="k" x="70" y="88" width="10" height="20" rx="1.5" />
                  <rect className="k" x="130" y="70" width="10" height="38" rx="1.5" />
                  <rect className="k" x="150" y="58" width="10" height="30" rx="1.5" />
                  <rect className="k" x="170" y="50" width="10" height="24" rx="1.5" />
                  <circle className="k" cx="48" cy="138" r="8" />
                  <circle className="af" cx="110" cy="138" r="9" />
                  <circle className="k" cx="172" cy="138" r="8" />
                </svg>
              </div>
              <h3>News on the chart</h3>
              <p>
                Token news is pinned to the candle it happened on, so you know why the chart moved.
              </p>
            </article>
            <article className="card">
              <div className="art">
                <svg viewBox="0 0 220 160">
                  <rect className="a" x="24" y="12" width="120" height="66" rx="12" />
                  <circle className="k" cx="44" cy="32" r="8" />
                  <path className="k" d="M58 30 H100" />
                  <path className="k" d="M38 50 H128" />
                  <path className="k" d="M38 62 H108" />
                  <path className="k" d="M84 78 V118" />
                  <circle className="af" cx="84" cy="118" r="5" />
                  <rect className="k" x="60" y="104" width="12" height="26" rx="2" />
                  <rect className="k" x="78" y="112" width="12" height="20" rx="2" />
                  <rect className="k" x="96" y="96" width="12" height="28" rx="2" />
                  <rect className="k" x="114" y="88" width="12" height="22" rx="2" />
                  <rect className="k" x="132" y="76" width="12" height="26" rx="2" />
                  <rect className="k" x="150" y="84" width="12" height="18" rx="2" />
                  <rect className="k" x="168" y="70" width="12" height="26" rx="2" />
                </svg>
              </div>
              <h3>Pin tweets to candles</h3>
              <p>
                Paste a tweet link and it pins to the candle it was posted on. Turn on community
                calls to see everyone&apos;s.
              </p>
            </article>
            <article className="card">
              <div className="art">
                <svg viewBox="0 0 220 160">
                  <circle className="k" cx="44" cy="34" r="12" />
                  <path className="k" d="M66 30 H130" />
                  <path className="k" d="M66 40 H104" opacity=".5" />
                  <circle className="af" cx="44" cy="80" r="12" />
                  <path className="k" d="M66 76 H140" />
                  <path className="k" d="M66 86 H112" opacity=".5" />
                  <circle className="k" cx="44" cy="126" r="12" />
                  <path className="k" d="M66 122 H124" />
                  <path className="k" d="M66 132 H98" opacity=".5" />
                  <rect className="a" x="158" y="64" width="44" height="32" rx="8" />
                  <path className="a" d="M170 80 l6 6 l12 -12" />
                </svg>
              </div>
              <h3>
                Wallet tracking <span className="beta">Beta</span>
              </h3>
              <p>
                Track Solana wallets you follow. Open a chart and see who&apos;s holding that token.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="features">
        <div className="wrap">
          <div className="f-label">Act</div>
          <div className="f-grid">
            <article className="card">
              <div className="art">
                <svg viewBox="0 0 220 160">
                  <circle className="k" cx="110" cy="80" r="70" opacity=".35" />
                  <circle className="k" cx="110" cy="80" r="52" opacity=".6" />
                  <circle className="k" cx="110" cy="80" r="34" />
                  <circle className="a" cx="110" cy="80" r="16" />
                  <circle className="af" cx="110" cy="80" r="5" />
                </svg>
              </div>
              <h3>Alerts</h3>
              <p>
                Your indicators watch the pair 24/7 and ping you on Telegram, Discord or a webhook.
              </p>
            </article>
            <article className="card">
              <div className="art">
                <svg viewBox="0 0 220 160">
                  <rect className="af" x="18" y="58" width="44" height="44" rx="10" />
                  <path className="k" d="M70 80 H150" />
                  <path className="k" d="M142 72 L150 80 L142 88" />
                  <path className="k" d="M70 72 L140 40" />
                  <path className="k" d="M70 88 L140 120" />
                  <rect className="k" x="158" y="60" width="40" height="40" rx="9" />
                  <rect className="k" x="146" y="22" width="28" height="28" rx="7" opacity=".5" />
                  <rect className="k" x="146" y="110" width="28" height="28" rx="7" opacity=".5" />
                </svg>
              </div>
              <h3>Drag-n-Swap</h3>
              <p>
                No wallet connection needed. You&apos;re routed to Blink, Jupiter, Raydium, Uniswap,
                1inch or Hyperliquid to sign.
              </p>
            </article>
            <article className="card">
              <div className="art">
                <svg viewBox="0 0 220 160">
                  <rect className="k" x="20" y="34" width="132" height="100" rx="12" />
                  <path className="k" d="M34 112 L60 96 L80 104 L104 72 L124 80 L140 58" />
                  <path className="k" d="M100 66 L140 50" strokeDasharray="3 4" />
                  <path className="a" d="M150 46 L196 12" />
                  <path className="a" d="M176 12 H196 V32" />
                </svg>
              </div>
              <h3>Post your call</h3>
              <p>
                Tweet the pair you&apos;re charting, drawings and all, straight to X from
                TrenchView.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="features">
        <div className="wrap">
          <div className="f-label">Keep track</div>
          <div className="f-grid">
            <article className="card">
              <div className="art">
                <svg viewBox="0 0 220 160" id="burst" />
              </div>
              <h3>Connect AI</h3>
              <p>
                Give Claude, ChatGPT or your own agent the same charts, backtests, alerts and swaps
                you have.
              </p>
            </article>
            <article className="card">
              <div className="art">
                <svg viewBox="0 0 220 160">
                  <path
                    className="af"
                    d="M52 30 l8.8 17.8 19.6 2.9 -14.2 13.8 3.4 19.5 -17.6 -9.2 -17.6 9.2 3.4 -19.5 -14.2 -13.8 19.6 -2.9z"
                  />
                  <path className="k" d="M104 42 H196" />
                  <path className="k" d="M104 56 H170" opacity=".5" />
                  <path
                    className="k"
                    d="M44 100 l4 8 9 1.3 -6.5 6.3 1.5 8.9 -8 -4.2 -8 4.2 1.5 -8.9 -6.5 -6.3 9 -1.3z"
                  />
                  <path className="k" d="M104 108 H196" />
                  <path className="k" d="M104 122 H160" opacity=".5" />
                </svg>
              </div>
              <h3>Watchlist</h3>
              <p>
                Star the pairs you care about and jump back to them in one tap, on desktop or phone.
              </p>
            </article>
            <article className="card">
              <div className="art">
                <svg viewBox="0 0 220 160">
                  <ellipse className="k" cx="110" cy="132" rx="56" ry="14" />
                  <path className="k" d="M54 132 V120" />
                  <path className="k" d="M166 132 V120" />
                  <ellipse className="k" cx="110" cy="112" rx="56" ry="14" />
                  <path className="k" d="M54 112 V100" />
                  <path className="k" d="M166 112 V100" />
                  <ellipse className="k" cx="110" cy="92" rx="56" ry="14" />
                  <path className="k" d="M54 92 V80" />
                  <path className="k" d="M166 92 V80" />
                  <ellipse className="a" cx="110" cy="66" rx="56" ry="14" />
                  <path className="a" d="M54 66 V78" />
                  <path className="a" d="M166 66 V78" />
                  <path className="k" d="M110 14 V40" />
                  <path className="k" d="M101 23 L110 14 L119 23" />
                </svg>
              </div>
              <h3>Count in units</h3>
              <p>
                Keep score in BTC, SOL or your own bag instead of dollars. More units is the win.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="cta">
        <div className="wrap">
          <div className="eyebrow">
            $15 / month <span style={{ opacity: 0.75 }}>(See Top 3 Trending Free Forever)</span>
          </div>
          <h2>
            Rotate before the
            <br />
            trenches <em>realise.</em>
          </h2>
          <p>Chart, test, alert and swap in one view.</p>
          <div className="btns">
            <a className="btn primary" href={appHref}>
              Discover Trenches
            </a>
            <Link className="btn" to="/docs">
              Read the docs ↗
            </Link>
            <Link className="btn" to="/story">
              Read the build story ↗
            </Link>
          </div>
          <div className="disclaimer">
            Charts and tools, not financial advice. Signals come from your indicators. We never hold
            your funds.
          </div>
        </div>
      </section>
    </div>
  );
}
