import { createFileRoute } from "@tanstack/react-router";
import { BuildStory } from "@/components/story/BuildStory";
import "@/components/story/story.css";

const title = "I built TradingView for the trenches · TrenchView";
const description =
  "How Wayne Anthony built TrenchView: 400 million possible token pairs, CoinGecko market data, Tyranno Trenches and tools for AI agents.";

export const Route = createFileRoute("/story")({
  staticData: { sitemap: true },
  head: () => ({
    links: [
      { rel: "canonical", href: "https://trenchview.app/story" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;1,6..72,400&display=swap",
      },
    ],
    meta: [
      { title },
      { name: "description", content: description },
      { name: "author", content: "Wayne Anthony" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "article" },
      { property: "og:url", content: "https://trenchview.app/story" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BuildStory,
});
