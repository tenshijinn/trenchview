import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { DocsArticle } from "@/components/DocsArticle";
import { getDoc } from "@/lib/docs-content";

export const Route = createFileRoute("/docs/$slug")({
  staticData: { sitemap: true },
  loader: ({ params }) => {
    const doc = getDoc(params.slug);
    if (!doc) throw notFound();
    return { slug: doc.slug, title: doc.title, description: doc.description };
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.title} — TrenchView Docs` : "Page not found — TrenchView Docs";
    const desc = loaderData?.description ?? "TrenchView documentation.";
    return {
      meta: [
        { title }, { name: "description", content: desc },
        { property: "og:title", content: title }, { property: "og:description", content: desc },
        { property: "og:type", content: "article" }, { name: "twitter:card", content: "summary_large_image" },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  component: DocRoute,
  errorComponent: () => <p className="text-muted-foreground">This page didn't load.</p>,
  notFoundComponent: () => (
    <div><h1 className="text-2xl font-bold">Page not found</h1>
      <Link to="/docs" className="mt-4 inline-block text-primary underline">Back to docs</Link></div>
  ),
});

function DocRoute() {
  const { slug } = Route.useLoaderData();
  return <DocsArticle doc={getDoc(slug)!} />;
}
