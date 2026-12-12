import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { HomeRotator } from "@/components/HomeRotator";
import videoAsset from "@/assets/tokens-bg-video-web.webm.asset.json";
import { BrandLogo } from "@/components/BrandLogo";
import { HomeFold } from "@/components/home/HomeFold";
import { getTopGainerPair, type TrendingPair } from "@/lib/market.functions";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400;1,6..72,500&family=Inter:wght@300;400;500;600&display=swap",
      },
    ],
    meta: [
      { title: "TrenchView — Know When To Rotate" },
      {
        name: "description",
        content:
          "Chart any token against any other token. Skip fiat, stables, ETH and SOL — see which side of the pair is actually stronger.",
      },
      { property: "og:title", content: "TrenchView — Know When To Rotate" },
      {
        property: "og:description",
        content:
          "Token-vs-token ratio charts with stacked indicators, drawing tools and switchable chart colours.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function Landing() {
  const [pair, setPair] = useState<TrendingPair | null>(null);
  useEffect(() => {
    getTopGainerPair()
      .then(setPair)
      .catch(() => undefined);
  }, []);

  const appHref = pair
    ? `/app?a=${encodeURIComponent(pair.tokenA.id)}&b=${encodeURIComponent(pair.tokenB.id)}`
    : "/app";
  const pct = pair?.ratioChange24h;
  const up = pct != null && pct >= 0;
  const cls = pct == null ? "" : up ? "upc" : "dn";

  return (
    <main>
      <div className="tv-stage">
        <video
          className="tv-tokens"
          src={videoAsset.url}
          autoPlay
          muted
          loop
          playsInline
          aria-hidden="true"
        />

        <header className="tv-header">
          <a href="/" aria-label="TrenchView home">
            <BrandLogo imageClassName="h-[34px] w-auto max-w-[60vw] object-contain object-left" />
          </a>
          <nav className="tv-nav" aria-label="Main">
            <a href="/docs">DOCS</a>
            <a className="tv-cta" href={appHref}>
              LAUNCH CHARTS
            </a>
          </nav>
        </header>

        <section className="tv-hero">
          <p className="tv-eyebrow" aria-live="polite">
            <span className="tk">${pair?.tokenA.symbol ?? "TOKEN A"}</span> is{" "}
            <span className={cls}>{pct == null ? "up/down" : up ? "up" : "down"}</span>{" "}
            <span className={cls}>{pct == null ? "X%" : `${Math.abs(pct).toFixed(1)}%`}</span>{" "}
            against <span className="tk">${pair?.tokenB.symbol ?? "TOKEN B"}</span>
          </p>
          <h1 className="tv-h1">
            Know when
            <br />
            to <em>rotate.</em>
          </h1>
          <p className="tv-lede">
            Discover which token is pumping harder, then rotate before the{" "}
            <span className="tv-lede-tail">
              trenches realise. <HomeRotator />
            </span>
          </p>
          <div className="tv-actions">
            <a className="tv-btn" href={appHref}>
              Discover Trenches
            </a>
            <a className="tv-link" href="#story">
              Learn more ↓
            </a>
          </div>
          <a
            className="tv-badge"
            href="https://www.shipnlaunch.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <img
              src="https://www.shipnlaunch.com/badges/featured-dark.svg"
              alt="Featured on ShipNLaunch"
              width={150}
              height={35}
            />
          </a>
        </section>

        <div className="tv-foot">
          <span>
            <b>TrenchView</b> Built by Arubaito Labs Ltd, UK. Copyright 2026-2027.
          </span>
        </div>
      </div>
      <HomeFold appHref={appHref} />
    </main>
  );
}
