import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import videoAsset from "@/assets/tokens-bg-video-web.webm.asset.json";
import arubaitoLogo from "@/assets/arubaito-logo.png";
import homeLogoAsset from "@/assets/trenchorsview-home-logo.png.asset.json";
import { getTopGainerPair, type TrendingPair } from "@/lib/market.functions";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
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
    getTopGainerPair().then(setPair).catch(() => undefined);
  }, []);

  const appHref = pair
    ? `/app?a=${encodeURIComponent(pair.tokenA.id)}&b=${encodeURIComponent(pair.tokenB.id)}`
    : "/app";
  const pct = pair?.ratioChange24h;

  return (
    <main className="landing-stage flex min-h-[100svh] flex-col bg-landing-surface text-landing-ink">
      <div className="relative h-[100svh] overflow-hidden">
        <video
          className="absolute inset-0 h-full w-full object-cover"
          src={videoAsset.url}
          autoPlay
          muted
          loop
          playsInline
          aria-hidden="true"
        />
        <div className="absolute inset-0 bg-landing-wash" />

        <section className="relative z-10 h-full font-mono">
          <div className="absolute left-[4%] top-[4%] sm:left-[3.8%] sm:top-[3.5%]">
            <h1
              className="max-w-[700px] text-[clamp(2.1rem,4vw,4.5rem)] font-bold leading-[0.9] text-landing-coral"
              style={{ fontFamily: "'Consolas', ui-monospace, monospace" }}
            >
              Know<br />When To<br />Rotate.
            </h1>
            <p className="mt-5 text-[clamp(1rem,2vw,1.65rem)] font-semibold">Get started at no cost</p>
          </div>

          <div className="absolute bottom-[4.2%] right-[2.5%] flex w-[min(92vw,560px)] flex-col items-end gap-5 sm:w-[min(58vw,560px)]">
            <p className="text-right text-[clamp(.9rem,1.8vw,1.45rem)] font-semibold leading-none">
              {pair ? (
                <>
                  <span className="font-bold text-primary">${pair.tokenA.symbol}</span> is{" "}
                  <span className={`font-bold ${pct == null ? "" : pct >= 0 ? "text-up" : "text-down"}`}>
                    {pct == null ? "up/down" : pct >= 0 ? "up" : "down"}
                  </span>{" "}
                  <span className={`font-bold ${pct == null ? "" : pct >= 0 ? "text-up" : "text-down"}`}>
                    {pct == null ? "X%" : `${Math.abs(pct).toFixed(1)}%`}
                  </span>{" "}
                  against <span className="font-bold text-primary">${pair.tokenB.symbol}</span>
                </>
              ) : (
                <>
                  <span className="font-bold text-primary">$Token A</span> is{" "}
                  <span className="font-bold">up/down</span>{" "}
                  <span className="font-bold">X%</span>{" "}
                  against <span className="font-bold text-primary">$Token B</span>
                </>
              )}
            </p>
            <a
              href={appHref}
              className="flex min-h-12 w-full items-center justify-center rounded-[16px] border-[3px] border-landing-coral px-5 text-center text-[clamp(.9rem,1.5vw,1.2rem)] font-bold text-landing-coral transition-colors hover:bg-landing-coral hover:text-landing-surface"
            >
              Discover Trenches
            </a>
          </div>
        </section>
      </div>

      <SiteFooter />
    </main>
  );
}

function XIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26L22.827 21.75h-6.56l-5.15-6.73-5.897 6.73H1.91l7.73-8.835L1.58 2.25h6.727l4.655 6.166L18.244 2.25Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
    </svg>
  );
}

function SiteFooter() {
  return (
    <footer className="relative z-10 border-t border-landing-wash px-6 py-7" style={{ backgroundColor: "#dfe0e6", color: "#181818" }}>
      <div className="mx-auto flex max-w-6xl flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col justify-end">
          <a href="/" aria-label="TrenchView home">
            <img
              src={homeLogoAsset.url}
              alt="TrenchView — built in trenches, for trenchoooors."
              width={300}
              height={60}
              className="h-[60px] w-[300px] max-w-full object-contain object-left"
            />
          </a>
        </div>

        <div className="flex gap-10 sm:gap-14">
          <nav className="flex flex-col gap-2">
            <h3 className="text-sm font-bold">General</h3>
            <span className="text-sm" style={{ color: "#181818", opacity: 0.6 }}>Docs</span>
          </nav>

          <nav className="flex flex-col gap-2">
            <h3 className="text-sm font-bold">Socials</h3>
            <a
              href="https://x.com/askrei_"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-sm transition-opacity hover:opacity-60"
              style={{ color: "#181818", opacity: 0.7 }}
            >
              <XIcon className="h-3.5 w-3.5" />
              Rei AI
            </a>
            <a
              href="https://x.com/arubaito_app"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-sm transition-opacity hover:opacity-60"
              style={{ color: "#181818", opacity: 0.7 }}
            >
              <XIcon className="h-3.5 w-3.5" />
              Arubaito
            </a>
          </nav>

          <nav className="flex flex-col gap-2">
            <h3 className="text-sm font-bold">Earn</h3>
            <a
              href="https://arubaito.app"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm transition-opacity hover:opacity-60"
              style={{ color: "#181818", opacity: 0.7 }}
            >
              Arubaito | Find Work in Web3
            </a>
            <a
              href="https://rei.chat"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm transition-opacity hover:opacity-60"
              style={{ color: "#181818", opacity: 0.7 }}
            >
              Rei AI | Earn from Crypto Bounties
            </a>
            <a
              href="https://zkprof.xyz"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm transition-opacity hover:opacity-60"
              style={{ color: "#181818", opacity: 0.7 }}
            >
              zkProf | Dox Privately to Get Hired
            </a>
          </nav>
        </div>
      </div>

      <div className="mx-auto mt-8 flex max-w-6xl flex-col items-center gap-3 border-t pt-5" style={{ borderColor: "rgba(24,24,24,0.12)" }}>
        <a href="https://arubaito.app" target="_blank" rel="noopener noreferrer">
          <img src={arubaitoLogo} alt="Arubaito Labs" className="h-8 w-auto" />
        </a>
        <p className="text-center text-xs" style={{ color: "#181818", opacity: 0.7 }}>
          TrenchView Built by Arubaito Labs Ltd, UK. Copyright 2026-2027.
        </p>
      </div>
    </footer>
  );
}
