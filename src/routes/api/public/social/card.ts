import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const query = z.object({
  a: z.string().min(1).max(120),
  b: z.string().min(1).max(120),
  exp: z.coerce.number().int().positive(),
  sig: z.string().regex(/^[0-9a-f]{64}$/),
});

const notFound = () => new Response("Not found", { status: 404 });

// Chart image for the owner's private social feed. Reachable without sign-in so a
// posting agent can download it, but only through a signed, expiring link minted
// by the owner-only MCP tool; anything else gets a 404.
export const Route = createFileRoute("/api/public/social/card")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const parsed = query.safeParse(Object.fromEntries(new URL(request.url).searchParams));
        if (!parsed.success) return notFound();
        const { a, b, exp, sig } = parsed.data;
        const { verifyCard } = await import("@/lib/social/card-sign");
        const secret = process.env["SOCIAL_CARD_SECRET"] ?? "";
        if (!(await verifyCard(secret, a, b, exp, sig, Math.floor(Date.now() / 1000)))) return notFound();

        const [{ supabaseAnon }, { loadPair }, { pairFacts }, { renderCard }] = await Promise.all([
          import("@/lib/mcp/supabase"),
          import("@/lib/social/pair-data"),
          import("@/lib/social/post"),
          import("@/lib/social/card-png"),
        ]);
        const pair = await loadPair(supabaseAnon(), a, b);
        const facts = pair ? pairFacts(pair.symbolA, pair.symbolB, pair.candles) : null;
        if (!pair || !facts) return notFound();
        const png = await renderCard(pair.candles, facts);
        return new Response(png.buffer as ArrayBuffer, {
          headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=1800" },
        });
      },
    },
  },
});
