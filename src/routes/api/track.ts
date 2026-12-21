import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { BOT_USER_AGENT, isAnalyticsEvent, isInternalHost } from "@/lib/analytics-events";
import { isOwnerUserId, optionalUserId } from "@/lib/auth.server";

const text = (max: number) => z.string().max(max).default("");
const schema = z.object({
  sid: z.string().regex(/^[a-zA-Z0-9-]{8,40}$/),
  ref: text(120),
  us: text(80),
  um: text(80),
  uc: text(80),
  events: z.array(z.object({
    e: z.string().max(48),
    t: z.number(),
    path: text(120),
    p: z.record(z.string().max(24), z.union([z.string().max(80), z.number(), z.boolean()])).optional(),
  })).min(1).max(25),
});

const done = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });

// Receives activity counts from the site's own pages. It only ever writes; it returns no data.
export const Route = createFileRoute("/api/track")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const agent = request.headers.get("user-agent") ?? "";
        if (!agent || BOT_USER_AGENT.test(agent)) return done();
        const parsed = schema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response(null, { status: 400 });
        const body = parsed.data;
        const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host).split(",")[0]!.trim();
        const userId = await optionalUserId();
        const internal = isInternalHost(host) || (await isOwnerUserId(userId));
        const rows = body.events.filter((item) => isAnalyticsEvent(item.e)).map((item) => {
          const props = Object.fromEntries(Object.entries(item.p ?? {}).slice(0, 8));
          return {
            event: item.e,
            session_id: body.sid,
            user_id: userId,
            path: item.path.split("?")[0] ?? "",
            host: host.slice(0, 120),
            referrer_host: body.ref.replace(/^www\./, "").toLowerCase(),
            utm_source: body.us,
            utm_medium: body.um,
            utm_campaign: body.uc,
            props,
            internal,
          };
        });
        if (rows.length) {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { error } = await supabaseAdmin.from("analytics_events").insert(rows);
          if (error) console.error("Activity could not be recorded.");
        }
        return done();
      },
    },
  },
});
