import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { generateDailySocialPostResult } from "@/lib/mcp/daily-social-post";
import { sealPreparation } from "@/lib/social/preparation-crypto";
import { preparationContext } from "@/lib/social/prepared-post.server";
import { SOCIAL_SLOTS } from "@/lib/social/schedule";

export const Route = createFileRoute("/api/public/cron/prepare-social")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const parsed = z.object({ slot: z.enum(["feature", "chart"]) }).strict()
          .safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: "Invalid slot" }, { status: 400 });
        const slot = parsed.data.slot;
        const now = new Date();
        const date = now.toISOString().slice(0, 10);
        const config = SOCIAL_SLOTS.find((item) => item.slot === slot);
        const secret = process.env["SOCIAL_CARD_SECRET"];
        if (!config || !secret) return Response.json({ error: "Preparation not configured" }, { status: 503 });

        // Privileged writes are confined to this authenticated cron handler.
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: existing, error: readError } = await supabaseAdmin.from("social_post_preparations")
          .select("post_date").eq("post_date", date).eq("slot", slot).maybeSingle();
        if (readError) return Response.json({ error: "Preparation storage unavailable" }, { status: 503 });
        if (existing) return Response.json({ ready: true, date, slot, already_prepared: true });
        try {
          // Try other fresh exact-ID pairs when the first lacks usable history;
          // an evening slot must never silently become another feature post.
          let result: Awaited<ReturnType<typeof generateDailySocialPostResult>> | undefined;
          for (let attempt = 0; attempt < (slot === "chart" ? 12 : 1); attempt++) {
            try {
              result = await generateDailySocialPostResult({ date, variation: config.variation + attempt }, slot, now);
              break;
            } catch (error) {
              if (attempt === (slot === "chart" ? 11 : 0)) throw error;
            }
          }
          if (!result) throw new Error("No scheduled post available.");
          const payload = {
            ...result,
            structuredContent: { ...result.structuredContent, prepared_at: now.toISOString(), scheduled_slot: slot },
          };
          const envelope = await sealPreparation(secret, preparationContext(date, slot), payload);
          const { error } = await supabaseAdmin.from("social_post_preparations")
            .upsert({ post_date: date, slot, envelope, prepared_at: now.toISOString() },
              { onConflict: "post_date,slot", ignoreDuplicates: true });
          if (error) throw new Error("Preparation could not be stored.");
          const cutoff = new Date(now.getTime() - 14 * 86_400_000).toISOString().slice(0, 10);
          const { error: cleanupError } = await supabaseAdmin.from("social_post_preparations").delete().lt("post_date", cutoff);
          if (cleanupError) console.error("Social preparation retention failed.");
          return Response.json({ ready: true, date, slot });
        } catch {
          console.error(`Social preparation failed: ${date} ${slot}`);
          return Response.json({ error: "No valid post prepared; retry without posting old content" }, { status: 503 });
        }
      },
    },
  },
});