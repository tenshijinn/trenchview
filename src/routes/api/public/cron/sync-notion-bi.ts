import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { runBiSync } from "@/lib/bi/sync.server";

const input = z.object({
  max_writes: z.number().int().min(1).max(3000).optional(),
  budget_ms: z.number().int().min(1000).max(540_000).optional(),
}).strict();

// Scheduled four times a day. Only the scheduler's signed request is accepted, and the
// response carries counts only, never report contents.
export const Route = createFileRoute("/api/public/cron/sync-notion-bi")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const parsed = input.safeParse(await request.json().catch(() => ({})));
        if (!parsed.success) return Response.json({ error: "Invalid options" }, { status: 400 });
        const result = await runBiSync({ maxWrites: parsed.data.max_writes ?? 80, budgetMs: parsed.data.budget_ms ?? 25_000 });
        return Response.json({ ok: result.ok, written: result.written, pending: result.pending }, { status: result.ok ? 200 : 500 });
      },
    },
  },
});
