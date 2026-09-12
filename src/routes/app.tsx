import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChartWorkspace } from "@/components/ChartWorkspace";

export const Route = createFileRoute("/app")({
  head: () => ({
    meta: [
      { title: "Ratio Charts — TrenchingView" },
      {
        name: "description",
        content:
          "Chart any token against any other token. Stack indicators, draw on the chart and switch chart colours.",
      },
      { property: "og:title", content: "Ratio Charts — TrenchingView" },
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
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Loading charts…
      </div>
    );
  }
  return <ChartWorkspace />;
}
