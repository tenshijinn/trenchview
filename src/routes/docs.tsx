import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Menu, Moon, Search, Sun, X } from "lucide-react";
import darkLogo from "@/assets/trenchorsview-dark-logo.png.asset.json";
import lightLogo from "@/assets/trenchorsview-light-logo.png.asset.json";
import { DOCS } from "@/lib/docs-content";

export const Route = createFileRoute("/docs")({ staticData: { sitemap: false }, component: DocsLayout });

function DocsLayout() {
  const [dark, setDark] = useState(true);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  useEffect(() => { if (localStorage.getItem("tv-theme") === "light") setDark(false); }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("light", !dark);
    localStorage.setItem("tv-theme", dark ? "dark" : "light");
  }, [dark]);

  const sections = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = DOCS.filter((d) => !s || (d.title + " " + d.description + " " + d.section).toLowerCase().includes(s));
    const map = new Map<string, typeof DOCS>();
    list.forEach((d) => map.set(d.section, [...(map.get(d.section) ?? []), d]));
    return [...map.entries()];
  }, [q]);

  const nav = (
    <nav className="space-y-6 text-sm">
      {sections.map(([section, pages]) => (
        <div key={section}>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">{section}</p>
          <ul className="space-y-0.5">
            {pages.map((p) => (
              <li key={p.slug}>
                <Link to="/docs/$slug" params={{ slug: p.slug }} onClick={() => setOpen(false)}
                  className="block rounded-lg px-3 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  activeProps={{ className: "block rounded-lg px-3 py-1.5 bg-muted font-medium text-primary" }}>
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {sections.length === 0 && <p className="text-muted-foreground">No pages match.</p>}
    </nav>
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-4 px-4 sm:px-6">
          <button className="lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu className="h-5 w-5" /></button>
          <a href="/" className="flex shrink-0 items-center gap-2" aria-label="TrenchView home">
            <img src={dark ? darkLogo.url : lightLogo.url} alt="TrenchView" className="h-7 w-auto" />
            <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">Docs</span>
          </a>
          <div className="relative ml-auto hidden max-w-xs flex-1 sm:block">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search docs…"
              className="h-9 w-full rounded-full border border-border bg-card pl-9 pr-3 text-sm outline-none focus:border-primary" />
          </div>
          <button onClick={() => setDark((d) => !d)} aria-label="Toggle theme" className="ml-auto grid h-9 w-9 place-items-center rounded-full border border-border sm:ml-0">
            {dark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
          <a href="/app" className="hidden rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground sm:inline-block">Launch Charts</a>
        </div>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 bg-background/80 lg:hidden" onClick={() => setOpen(false)}>
          <div className="h-full w-72 overflow-y-auto border-r border-border bg-card p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex justify-end"><button aria-label="Close menu" onClick={() => setOpen(false)}><X className="h-5 w-5" /></button></div>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search docs…" className="mb-5 h-9 w-full rounded-full border border-border bg-background px-3 text-sm" />
            {nav}
          </div>
        </div>
      )}
      <div className="mx-auto flex max-w-[1400px] gap-10 px-4 sm:px-6">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 overflow-y-auto border-r border-border py-8 pr-4 lg:block">{nav}</aside>
        <main className="min-w-0 flex-1 py-10"><Outlet /></main>
      </div>
    </div>
  );
}
