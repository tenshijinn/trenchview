import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type AlertRow = {
  id: string;
  token_a: string;
  token_b: string;
  symbol_a: string;
  symbol_b: string;
  timeframe: string;
  kind: string;
  config: Record<string, string | number | boolean | null>;
  notify_email: boolean;
  notify_telegram: boolean;
  enabled: boolean;
  last_fired_at: string | null;
};

export const listAlerts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AlertRow[]> => {
    const { data } = await (context.supabase as any)
      .from("alerts")
      .select("*")
      .order("created_at", { ascending: false });
    return (data ?? []) as AlertRow[];
  });

const createSchema = z.object({
  tokenA: z.string().min(1),
  tokenB: z.string().min(1),
  symbolA: z.string().min(1),
  symbolB: z.string().min(1),
  timeframe: z.string().min(1),
  kind: z.string().min(1),
  config: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).default({}),
  notifyEmail: z.boolean(),
  notifyTelegram: z.boolean(),
});

export const createAlert = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => createSchema.parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean; error?: string }> => {
    const { isMember } = await import("./auth.server");
    if (!(await isMember(context.userId))) {
      return { ok: false, error: "Alerts are a member feature." };
    }
    const { error } = await (context.supabase as any).from("alerts").insert({
      user_id: context.userId,
      token_a: data.tokenA,
      token_b: data.tokenB,
      symbol_a: data.symbolA,
      symbol_b: data.symbolB,
      timeframe: data.timeframe,
      kind: data.kind,
      config: data.config,
      notify_email: data.notifyEmail,
      notify_telegram: data.notifyTelegram,
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  });

export const deleteAlert = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    await (context.supabase as any).from("alerts").delete().eq("id", data.id);
    return { ok: true };
  });

/** Returns (creating if needed) the short code the user sends to the Telegram bot. */
export const getTelegramLink = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({ context }): Promise<{ code: string; linked: boolean; bot: string | null }> => {
      const bot = process.env["TELEGRAM_BOT_USERNAME"] ?? null;
      const { data } = await (context.supabase as any)
        .from("telegram_links")
        .select("code,chat_id")
        .eq("user_id", context.userId)
        .maybeSingle();
      if (data) return { code: data.code, linked: Boolean(data.chat_id), bot };
      const code = Math.random().toString(36).slice(2, 8).toUpperCase();
      await (context.supabase as any)
        .from("telegram_links")
        .insert({ user_id: context.userId, code });
      return { code, linked: false, bot };
    },
  );
