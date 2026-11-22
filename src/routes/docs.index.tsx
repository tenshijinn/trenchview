import { createFileRoute } from "@tanstack/react-router";
import { DocsArticle } from "@/components/DocsArticle";
import { DOCS } from "@/lib/docs-content";

export const Route = createFileRoute("/docs/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "TrenchView Docs — Ratio charting guide" },
      { name: "description", content: "Learn how TrenchView works: token-vs-token charts, indicators, backtesting, community calls, alerts, AI assistants and membership." },
      { property: "og:title", content: "TrenchView Docs — Ratio charting guide" },
      { property: "og:description", content: "Everything about TrenchView: how it works and how to use it." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <DocsArticle doc={DOCS[0]!} />,
});
