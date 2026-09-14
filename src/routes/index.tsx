import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import videoAsset from "@/assets/tokens-bg-video-web.webm.asset.json";
import { getTopGainerPair, type TrendingPair } from "@/lib/market.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TrenchingView — Know When To Rotate" },
      {
        name: "description",
        content:
          "Chart any token against any other token. Skip fiat, stables, ETH and SOL — see which side of the pair is actually stronger.",
      },
      { property: "og:title", content: "TrenchingView — Know When To Rotate" },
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
    <main className="landing-stage relative min-h-[100svh] overflow-hidden bg-landing-surface text-landing-ink">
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

      <section className="relative z-10 min-h-[100svh] font-mono">
        <div className="absolute left-[4%] top-[4%] sm:left-[3.8%] sm:top-[3.5%]">
          <h1
            className="max-w-[700px] text-[clamp(2.1rem,4vw,4.5rem)] font-bold leading-[0.9] text-landing-coral"
            style={{ fontFamily: "'Consolas', ui-monospace, monospace" }}
          >
            Know<br />When To<br />Rotate.
          </h1>
          <p className="mt-5 text-[clamp(1rem,2vw,1.65rem)] font-semibold">Get started at no cost</p>
        </div>

        <div className="absolute bottom-[4.2%] right-[2.5%] flex w-[min(92vw,420px)] flex-col items-end gap-5 sm:w-[min(46vw,420px)]">
          <p className="text-right text-[clamp(.9rem,1.8vw,1.45rem)] font-semibold leading-none">
            {pair ? (
              <>
                <span className="font-bold">{pair.tokenA.symbol}</span> is{" "}
                <span className={`font-bold ${pct == null ? "" : pct >= 0 ? "text-up" : "text-down"}`}>
                  {pct == null ? "up/down" : pct >= 0 ? "up" : "down"}
                </span>{" "}
                <span className={`font-bold ${pct == null ? "" : pct >= 0 ? "text-up" : "text-down"}`}>
                  {pct == null ? "X%" : `${Math.abs(pct).toFixed(1)}%`}
                </span>{" "}
                against <span className="font-bold">{pair.tokenB.symbol}</span>
              </>
            ) : (
              <>
                <span className="font-bold">Token A</span> is{" "}
                <span className="font-bold">up/down</span>{" "}
                <span className="font-bold">X%</span>{" "}
                against <span className="font-bold">Token B</span>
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
    </main>
  );
}
