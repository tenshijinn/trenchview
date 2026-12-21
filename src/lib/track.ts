// Browser-side activity counter. Events are queued and sent in small batches after the
// interaction, so counting never delays what the visitor is doing.
import { supabase } from "@/integrations/supabase/client";
import type { AnalyticsEvent } from "./analytics-events";

type Prop = string | number | boolean;
type Queued = { e: AnalyticsEvent; t: number; path: string; p?: Record<string, Prop> };
type Visit = { sid: string; ref: string; us: string; um: string; uc: string };

const KEY = "tv-visit";
let queue: Queued[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let listening = false;

/** One id per browser tab visit; it is not kept between visits and identifies no person. */
function visit(): Visit {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Visit | null;
    if (saved?.sid) return saved;
  } catch { /* Storage may be blocked; fall through to a one-off id. */ }
  const q = new URLSearchParams(location.search);
  let ref = "";
  try {
    const host = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : "";
    if (host && host !== location.hostname.replace(/^www\./, "")) ref = host;
  } catch { /* Unparseable referrer counts as direct. */ }
  const fresh: Visit = {
    sid: crypto.randomUUID(),
    ref,
    us: (q.get("utm_source") ?? q.get("ref") ?? "").slice(0, 80),
    um: (q.get("utm_medium") ?? "").slice(0, 80),
    uc: (q.get("utm_campaign") ?? "").slice(0, 80),
  };
  try { sessionStorage.setItem(KEY, JSON.stringify(fresh)); } catch { /* Optional. */ }
  return fresh;
}

async function flush() {
  if (timer) { clearTimeout(timer); timer = null; }
  if (!queue.length) return;
  const events = queue.splice(0, 25);
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    await fetch("/api/track", {
      method: "POST",
      keepalive: true,
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ ...visit(), events }),
    });
  } catch { /* Counting is best effort and must never surface to the visitor. */ }
  if (queue.length) timer = setTimeout(() => void flush(), 2000);
}

export function track(event: AnalyticsEvent, props?: Record<string, Prop>) {
  if (typeof window === "undefined") return;
  try {
    if (queue.length >= 100) return;
    queue.push({ e: event, t: Date.now(), path: location.pathname.slice(0, 120), ...(props ? { p: props } : {}) });
    if (!listening) {
      listening = true;
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") void flush(); });
    }
    if (!timer) timer = setTimeout(() => void flush(), 2000);
  } catch { /* Never let counting break the page. */ }
}
