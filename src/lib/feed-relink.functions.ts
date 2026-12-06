import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { FeedRelink } from "./feed-relink";

const asset = z.object({ id: z.string().min(1).max(200), symbol: z.string().max(40) });

/** Reports which of a chart's assets lost their CoinGecko listing, and the verified successor if any. */
export const checkFeedRelink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ assets: z.array(asset).min(1).max(2) }))
  .handler(async ({ data, context }): Promise<FeedRelink[]> => {
    const { isMember } = await import("./auth.server");
    if (!(await isMember(context.userId))) return [];
    const { findRelink } = await import("./feed-relink.server");
    const found = await Promise.all(data.assets.map(a => findRelink(a.id, a.symbol).catch(() => null)));
    return found.filter((r): r is FeedRelink => r !== null);
  });

/** Moves the caller's own favorites and alerts to the verified successor; the match is re-checked here. */
export const applyFeedRelink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(asset)
  .handler(async ({ data, context }): Promise<{ replacement: NonNullable<FeedRelink["replacement"]>; updated: number }> => {
    const { isMember } = await import("./auth.server");
    if (!(await isMember(context.userId))) throw new Error("Favorites are a member feature.");
    const { findRelink } = await import("./feed-relink.server");
    const replacement = (await findRelink(data.id, data.symbol))?.replacement;
    if (!replacement) throw new Error("No verified replacement listing was found for this asset.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    let updated = 0;
    for (const table of ["watchlist", "alerts"] as const) {
      for (const side of ["a", "b"] as const) {
        const { data: rows, error } = await db.from(table).select("id").eq("user_id", context.userId).eq(`token_${side}`, data.id);
        if (error) throw new Error(error.message);
        for (const row of (rows ?? []) as { id: string }[]) {
          const moved = await db.from(table)
            .update({ [`token_${side}`]: replacement.id, [`symbol_${side}`]: replacement.symbol })
            .eq("id", row.id).eq("user_id", context.userId);
          // The successor pair is already saved: drop the dead duplicate.
          if (moved.error?.code === "23505") await db.from(table).delete().eq("id", row.id).eq("user_id", context.userId);
          else if (moved.error) throw new Error(moved.error.message);
          updated++;
        }
      }
    }
    return { replacement, updated };
  });
