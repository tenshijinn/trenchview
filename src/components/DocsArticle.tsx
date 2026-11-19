import { Link } from "@tanstack/react-router";
import { DOCS, type DocPage } from "@/lib/docs-content";

export function DocsArticle({ doc }: { doc: DocPage }) {
  const i = DOCS.findIndex((d) => d.slug === doc.slug);
  const prev = DOCS[i - 1];
  const next = DOCS[i + 1];
  return (
    <div className="flex gap-10">
      <article className="min-w-0 max-w-3xl flex-1 pb-20">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">{doc.section}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{doc.title}</h1>
        <p className="mt-3 text-lg text-muted-foreground">{doc.description}</p>
        {doc.body}
        <nav className="mt-14 grid gap-4 sm:grid-cols-2">
          {prev ? (
            <Link to="/docs/$slug" params={{ slug: prev.slug }} className="rounded-xl border border-border p-4 hover:border-primary">
              <span className="text-xs text-muted-foreground">← Previous</span>
              <span className="block font-medium">{prev.title}</span>
            </Link>
          ) : <span />}
          {next && (
            <Link to="/docs/$slug" params={{ slug: next.slug }} className="rounded-xl border border-border p-4 text-right hover:border-primary">
              <span className="text-xs text-muted-foreground">Next →</span>
              <span className="block font-medium">{next.title}</span>
            </Link>
          )}
        </nav>
      </article>
      <aside className="sticky top-20 hidden h-fit w-52 shrink-0 xl:block">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">On this page</p>
        <ul className="mt-3 space-y-2 border-l border-border text-sm">
          {doc.headings.map((h) => (
            <li key={h.id}><a href={`#${h.id}`} className="-ml-px block border-l border-transparent pl-3 text-muted-foreground hover:border-primary hover:text-foreground">{h.text}</a></li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
