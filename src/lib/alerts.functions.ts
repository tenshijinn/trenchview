import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cleanSignals, MAX_ALERT_SIGNALS } from "./alert-signal";
import { stopConfig } from "./stop-levels";

export type AlertRow = {
  id: string;
  token_a: string;
  token_b: string;
  symbol_a: string;
  symbol_b: string;
  timeframe: string;
  kind: string;
  config: Record<string, string | number | boolean | null | string[]>;
  notify_email: boolean;
  notify_telegram: boolean;
  notify_email_address: string | null;
  enabled: boolean;
  last_state: string | null;
  last_fired_at: string | null;
};

export type DeliveryRow = {
  id: string;
  channel: string;
  message: string;
  ok: boolean;
  detail: string | null;
  created_at: string;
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

/** Recent send attempts, successful or not, for the signed-in user. */
export const listDeliveries = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<DeliveryRow[]> => {
    const { data } = await (context.supabase as any)
      .from("alert_deliveries")
      .select("id,channel,message,ok,detail,created_at")
      .order("created_at", { ascending: false })
      .limit(15);
    return (data ?? []) as DeliveryRow[];
  });

/** When the background checker last ran, so the page can show it is alive. */
export const getAlertRunStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<{ at: string | null; checked: number }> => {
    // job_runs is not readable by users directly; read only the latest
    // timestamp/count server-side after the caller is authenticated.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await (supabaseAdmin as any)
      .from("job_runs")
      .select("created_at,checked")
      .eq("job", "run-alerts")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return { at: data?.created_at ?? null, checked: data?.checked ?? 0 };
  });

const createSchema = z.object({
  tokenA: z.string().min(1),
  tokenB: z.string().min(1),
  symbolA: z.string().min(1),
  symbolB: z.string().min(1),
  timeframe: z.string().min(1),
  kind: z.enum(["signals", "ratio_move"]),
  signals: z.array(z.string()).max(MAX_ALERT_SIGNALS).default([]),
  trailingStop: z.union([z.boolean(), z.literal(0), z.literal(1), z.literal(2), z.literal(4)]).default(false),
  pct: z.number().min(0.1).max(1000).default(10),
  notifyEmail: z.boolean(),
  notifyTelegram: z.boolean(),
  notifyEmailAddress: z.string().trim().email().max(200).nullable().default(null),
});

export const createAlert = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => createSchema.parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean; error?: string }> => {
    const { isMember } = await import("./auth.server");
    if (!(await isMember(context.userId))) {
      return { ok: false, error: "Alerts are a member feature." };
    }
    const signals = cleanSignals(data.signals);
    if (data.kind === "signals" && !signals.length) {
      return { ok: false, error: `Pick between 1 and ${MAX_ALERT_SIGNALS} indicators.` };
    }
    // Stored in one fixed shape so the same combination can't be saved twice.
    const config =
      data.kind === "signals" ? { signals, trailingStop: stopConfig(data.trailingStop) } : { pct: data.pct };
    const { error } = await (context.supabase as any).from("alerts").insert({
      user_id: context.userId,
      token_a: data.tokenA,
      token_b: data.tokenB,
      symbol_a: data.symbolA,
      symbol_b: data.symbolB,
      timeframe: data.timeframe,
      kind: data.kind,
      config,
      notify_email: data.notifyEmail,
      notify_telegram: data.notifyTelegram,
      notify_email_address: data.notifyEmail ? data.notifyEmailAddress : null,
    });
    if (error) {
      if ((error as any).code === "23505") {
        return { ok: false, error: "You already have that exact alert." };
      }
      return { ok: false, error: error.message };
    }
    return { ok: true };
  });

export const deleteAlert = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    await (context.supabase as any).from("alerts").delete().eq("id", data.id);
    return { ok: true };
  });

/** Sends a sample notification right away so the user can prove delivery works. */
export const sendTestAlert = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        email: z.boolean(),
        telegram: z.boolean(),
        emailTo: z.string().trim().email().max(200).nullable().default(null),
      })
      .parse(d),
  )
  .handler(
    async ({
      data,
      context,
    }): Promise<{ ok: boolean; results: Array<{ channel: string; ok: boolean; detail: string | null }> }> => {
      if (!data.email && !data.telegram) return { ok: false, results: [] };
      const { isMember } = await import("./auth.server");
      if (!(await isMember(context.userId))) return { ok: false, results: [] };
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { deliver } = await import("./notify.server");
      const results = await deliver(supabaseAdmin as any, {
        userId: context.userId,
        alertId: null,
        message:
          "Test notification from TrenchView. If you can read this, your alerts will reach you.",
        email: data.email,
        telegram: data.telegram,
        emailTo: data.email ? data.emailTo : null,
        subject: "TrenchView test notification",
      });
      return { ok: results.every((r) => r.ok), results };
    },
  );

/** Returns (creating if needed) the short code the user sends to the Telegram bot. */
export const getTelegramLink = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({
      context,
    }): Promise<{ code: string; linked: boolean; muted: boolean; bot: string | null }> => {
      const bot = process.env["TELEGRAM_BOT_USERNAME"] ?? null;
      const { data } = await (context.supabase as any)
        .from("telegram_links")
        .select("code,chat_id,muted")
        .eq("user_id", context.userId)
        .maybeSingle();
      if (data)
        return {
          code: data.code,
          linked: Boolean(data.chat_id),
          muted: Boolean(data.muted),
          bot,
        };
      const code = Math.random().toString(36).slice(2, 8).toUpperCase();
      await (context.supabase as any)
        .from("telegram_links")
        .insert({ user_id: context.userId, code });
      return { code, linked: false, muted: false, bot };
    },
  );

/** Issues a fresh linking code (and drops any existing link). */
export const regenerateTelegramCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ code: string }> => {
    const code = Math.random().toString(36).slice(2, 8).toUpperCase();
    const db = context.supabase as any;
    const { data } = await db
      .from("telegram_links")
      .select("user_id")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (data) {
      await db
        .from("telegram_links")
        .update({ code, chat_id: null, linked_at: null, muted: false })
        .eq("user_id", context.userId);
    } else {
      await db.from("telegram_links").insert({ user_id: context.userId, code });
    }
    return { code };
  });

export const unlinkTelegram = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ok: boolean }> => {
    await (context.supabase as any)
      .from("telegram_links")
      .update({ chat_id: null, linked_at: null })
      .eq("user_id", context.userId);
    return { ok: true };
  });
