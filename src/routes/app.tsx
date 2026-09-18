import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { ChartWorkspace } from "@/components/ChartWorkspace";

export const Route = createFileRoute("/app")({
  validateSearch: z.object({
    a: z.string().optional(),
    b: z.string().optional(),
  }),
  head: () => ({
    meta: [
      { title: "Ratio Charts — TrenchorsView" },
      {
        name: "description",
        content:
          "Chart any token against any other token. Stack indicators, draw on the chart and switch chart colours.",
      },
      { property: "og:title", content: "Ratio Charts — TrenchorsView" },
      {
        property: "og:description",
        content: "Token-vs-token ratio charts with stacked indicators and drawing tools.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AppPage,
});

function AppPage() {
  const { a, b } = Route.useSearch();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Loading charts…
      </div>
    );
  }
  return <ChartWorkspace initialA={a} initialB={b} />;
}
