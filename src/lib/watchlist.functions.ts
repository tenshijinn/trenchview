import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { unavailableAssetIds } from "./asset-status";

export const WATCHLIST_LIMIT = 50;

export type WatchItem = {
  id: string;
  token_a: string;
  token_b: string;
  symbol_a: string;
  symbol_b: string;
  /** 24h change of A measured against B, in percent. */
  chg: number | null;
  delisted_a?: boolean;
  delisted_b?: boolean;
  unavailable_a?: boolean;
  unavailable_b?: boolean;
};

async function assertMember(userId: string) {
  const { isMember } = await import("./auth.server");
  if (!(await isMember(userId))) throw new Error("The watchlist is a member feature.");
}

export const listWatchlist = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ member: boolean; items: WatchItem[] }> => {
    const { isMember } = await import("./auth.server");
    if (!(await isMember(context.userId))) return { member: false, items: [] };
    const { data } = await context.supabase
      .from("watchlist")
      .select("id,token_a,token_b,symbol_a,symbol_b")
      .order("created_at", { ascending: false })
      .limit(WATCHLIST_LIMIT);
    const rows = data ?? [];
    const ids = [...new Set(rows.flatMap((r) => [r.token_a, r.token_b]))];
    const { hyperliquidDelisted } = await import("./hyperliquid.server");
    const delisted = new Set(await hyperliquidDelisted(ids));
    const chg = new Map<string, number | null>();
    let unavailable = new Set<string>();
    if (ids.length) {
      const { data: t, error: tokenError } = await context.supabase
        .from("market_tokens")
        .select("id,chg_24h")
        .in("id", ids);
      for (const x of t ?? []) chg.set(x.id, x.chg_24h);
      unavailable = new Set(unavailableAssetIds(ids, tokenError ? null : (t ?? []).map(x => x.id)));
    }
    return {
      member: true,
      items: rows.map((r) => {
        const a = chg.get(r.token_a);
        const b = chg.get(r.token_b);
        return {
          ...r,
          delisted_a: delisted.has(r.token_a),
          delisted_b: delisted.has(r.token_b),
          unavailable_a: unavailable.has(r.token_a),
          unavailable_b: unavailable.has(r.token_b),
          chg: delisted.has(r.token_a) || delisted.has(r.token_b) || a == null || b == null ? null : ((1 + a / 100) / (1 + b / 100) - 1) * 100,
        };
      }),
    };
  });

export const addWatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      token_a: z.string().min(1).max(200),
      token_b: z.string().min(1).max(200),
      symbol_a: z.string().max(40),
      symbol_b: z.string().max(40),
    }),
  )
  .handler(async ({ data, context }) => {
    await assertMember(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any)
      .from("watchlist")
      .insert({ ...data, user_id: context.userId });
    if (error && error.code !== "23505") throw new Error(error.message);
    return { ok: true };
  });

export const removeWatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    await context.supabase.from("watchlist").delete().eq("id", data.id);
    return { ok: true };
  });
