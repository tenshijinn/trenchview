import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, ExternalLink, Images, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { getSocialScreenshots } from "@/lib/social/gallery.functions";

const screenshotsQuery = queryOptions({
  queryKey: ["owner-social-screenshots"],
  queryFn: () => getSocialScreenshots(),
  staleTime: 60_000,
});

export const Route = createFileRoute("/_authenticated/social-screenshots")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Social screenshots — TrenchView" },
      { name: "description", content: "Private review of TrenchView's social screenshot collection." },
      { property: "og:title", content: "Social screenshots — TrenchView" },
      { property: "og:description", content: "TrenchView's private product screenshot collection." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(screenshotsQuery),
  errorComponent: () => (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-2xl font-semibold">Owner access required</h1>
      <Button asChild variant="outline" className="mt-6"><Link to="/app">Back to chart</Link></Button>
    </main>
  ),
  component: ScreenshotGallery,
});

const topicLabel = (topic: string) => topic.replace(/-/g, " ");

function ScreenshotGallery() {
  const { data: shots } = useSuspenseQuery(screenshotsQuery);
  const [search, setSearch] = useState("");
  const [active, setActive] = useState<number | null>(null);
  const filtered = shots.filter((shot) => `${shot.name} ${topicLabel(shot.topic)}`.includes(search.toLowerCase().trim()));
  const topics = [...new Set(filtered.map((shot) => shot.topic))];
  const selected = active === null ? undefined : shots[active];

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground"><Images className="size-4" />TrenchView / Private collection</div>
            <h1 className="text-2xl font-semibold">Social screenshots</h1>
            <p className="mt-1 text-sm text-muted-foreground">{shots.length} images · {new Set(shots.map((shot) => shot.topic)).size} features</p>
          </div>
          <Button asChild variant="outline"><Link to="/app"><ArrowLeft />Chart</Link></Button>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-5 py-6 sm:px-8">
        <div className="relative mb-8 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search screenshots" aria-label="Search screenshots" />
        </div>
        {topics.map((topic) => (
          <section key={topic} className="mb-10">
            <h2 className="mb-4 flex items-center gap-3 text-lg font-semibold capitalize">{topicLabel(topic)}<span className="font-mono text-xs font-normal text-muted-foreground">{filtered.filter((shot) => shot.topic === topic).length}</span></h2>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.filter((shot) => shot.topic === topic).map((shot) => (
                <Button key={shot.name} variant="ghost" className="h-auto min-w-0 flex-col items-stretch gap-0 overflow-hidden rounded-md border border-border p-0 text-left" onClick={() => setActive(shots.indexOf(shot))} aria-label={`View ${shot.name}`}>
                  <img src={shot.url} alt={shot.name} loading="lazy" className="aspect-video w-full bg-muted object-contain" />
                  <span className="truncate px-3 py-3 font-mono text-xs text-muted-foreground">{shot.name}</span>
                </Button>
              ))}
            </div>
          </section>
        ))}
        {filtered.length === 0 && <p className="text-muted-foreground">No screenshots found.</p>}
      </div>
      <Dialog open={selected !== undefined} onOpenChange={(open) => { if (!open) setActive(null); }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-6xl rounded-md p-4" aria-describedby={undefined}>
          <DialogTitle className="pr-8 font-mono text-sm">{selected?.name}</DialogTitle>
          {selected && <img src={selected.url} alt={selected.name} className="max-h-[70dvh] w-full object-contain" />}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" title="Previous screenshot" aria-label="Previous screenshot" disabled={active === null || active === 0} onClick={() => setActive((index) => index === null ? null : index - 1)}><ArrowLeft /></Button>
              <span className="font-mono text-xs text-muted-foreground">{active === null ? 0 : active + 1} / {shots.length}</span>
              <Button variant="outline" size="icon" title="Next screenshot" aria-label="Next screenshot" disabled={active === null || active === shots.length - 1} onClick={() => setActive((index) => index === null ? null : index + 1)}><ArrowRight /></Button>
            </div>
            {selected && <Button asChild variant="outline"><a href={selected.url} target="_blank" rel="noreferrer"><ExternalLink />Original</a></Button>}
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}