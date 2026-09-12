import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Layers, PencilLine, Palette, Scale } from "lucide-react";
import coinStack from "@/assets/coin-stack.png";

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

const FEATURES = [
  {
    Icon: Scale,
    title: "Any token : any token",
    body: "Build a live ratio candle chart between two tokens. No USD leg, no stablecoin detour — just relative strength.",
  },
  {
    Icon: Layers,
    title: "Stack your indicators",
    body: "Run EMAs, Bollinger, Supertrend, VWAP, RSI, MACD and ADX together. Overlays and oscillator panes at the same time.",
  },
  {
    Icon: PencilLine,
    title: "Draw on the chart",
    body: "Trend lines, horizontal levels, boxes, measured moves, text labels and stickers — anchored to the data, not the screen.",
  },
  {
    Icon: Palette,
    title: "Switch chart colours",
    body: "Five candle palettes plus an AMOLED dark and cream light theme. Make the chart read the way your eyes want it to.",
  },
];

function Landing() {
  return (
    <main className="min-h-screen">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <span className="text-xl font-bold tracking-tight text-primary">
          Trenching<span className="text-accent">View</span>
        </span>
        <Link
          to="/app"
          className="rounded-xl border-2 border-accent px-4 py-2 font-mono text-sm font-semibold text-accent transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          Open app
        </Link>
      </nav>

      <section className="grid-backdrop border-y-2 border-border">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-6 py-16 md:grid-cols-2 md:py-24">
          <div>
            <h1 className="text-5xl font-bold uppercase leading-[0.95] tracking-tight text-accent sm:text-6xl lg:text-7xl">
              Know
              <br />
              when to
              <br />
              rotate.
            </h1>
            <p className="mt-6 font-mono text-base text-muted-foreground">Get started at no cost</p>
            <p className="mt-4 max-w-md text-base text-foreground/80">
              Comparing everything against fiat, stables, ETH or SOL hides the only question that
              matters in the trenches: which of these two is winning right now?
            </p>
            <Link
              to="/app"
              className="mt-8 inline-flex items-center gap-2 rounded-xl border-2 border-accent px-6 py-3.5 font-mono text-base font-semibold text-accent transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              Discover Trenches <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="relative">
            <img
              src={coinStack}
              alt="Stack of crypto coins representing token-vs-token rotation"
              width={1104}
              height={1104}
              className="mx-auto w-[78%] max-w-sm drop-shadow-2xl md:w-full md:max-w-md"
            />
            <p className="mt-2 text-right font-mono text-sm text-muted-foreground">
              Token A is <span className="font-bold text-up">up 12.4%</span> against{" "}
              <span className="font-bold text-foreground">Token B</span>
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <h2 className="text-3xl font-bold tracking-tight">Built for rotation, not price watching</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {FEATURES.map(({ Icon, title, body }) => (
            <article key={title} className="panel-frame p-6">
              <Icon className="h-6 w-6 text-primary" />
              <h3 className="mt-4 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y-2 border-border bg-panel">
        <div className="mx-auto grid max-w-6xl gap-8 px-6 py-14 sm:grid-cols-3">
          {[
            ["01", "Pick two tokens", "Search any listed token for each side of the pair."],
            ["02", "Read the ratio", "Candles show one token priced in the other, on your timeframe."],
            ["03", "Rotate", "When the ratio rolls over, the stronger side has changed."],
          ].map(([n, t, b]) => (
            <div key={n}>
              <span className="font-mono text-sm text-primary">{n}</span>
              <h3 className="mt-2 text-lg font-bold">{t}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{b}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-10 text-sm text-muted-foreground">
        <span>
          Trenching<span className="text-accent">View</span> — market data by CoinGecko. Not
          financial advice.
        </span>
        <Link to="/app" className="font-semibold text-primary hover:underline">
          Open the charts
        </Link>
      </footer>
    </main>
  );
}
