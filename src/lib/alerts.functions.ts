import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cleanSignals, MAX_ALERT_SIGNALS } from "./alert-signal";
import { stopConfig } from "./stop-levels";
import { checkWebhookUrl } from "./alert-webhook";

export type WebhookInfo = { url: string; hasSecret: boolean } | null;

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
  notify_webhook: boolean;
  enabled: boolean;
  last_state: string | null;
  last_fired_at: string | null;
  runner_current_symbol?: string | null;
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
    const rows = (data ?? []) as AlertRow[];
    const ids = rows.filter(a => a.kind === "trending_runner").map(a => a.id);
    if (!ids.length) return rows;
    const { data: positions } = await context.supabase.from("runner_positions").select("alert_id,current_symbol").in("alert_id", ids);
    const symbols = new Map((positions ?? []).map(p => [p.alert_id, p.current_symbol]));
    return rows.map(row => row.kind === "trending_runner" ? { ...row, runner_current_symbol: symbols.get(row.id) ?? row.symbol_b } : row);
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
  kind: z.enum(["signals", "ratio_move", "trending_runner"]),
  signals: z.array(z.string()).max(MAX_ALERT_SIGNALS).default([]),
  trailingStop: z.union([z.boolean(), z.literal(0), z.literal(1), z.literal(2), z.literal(4)]).default(false),
  pct: z.number().min(0.1).max(1000).default(10),
  notifyEmail: z.boolean(),
  notifyTelegram: z.boolean(),
  notifyEmailAddress: z.string().trim().email().max(200).nullable().default(null),
  notifyWebhook: z.boolean().default(false),
});

export const createAlert = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => createSchema.parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean; error?: string; id?: string }> => {
    const { isMember } = await import("./auth.server");
    if (!(await isMember(context.userId))) {
      return { ok: false, error: "Alerts are a member feature." };
    }
    if (data.notifyWebhook) {
      const { data: hook } = await (context.supabase as any)
        .from("alert_webhooks")
        .select("user_id")
        .eq("user_id", context.userId)
        .maybeSingle();
      if (!hook) return { ok: false, error: "Save your webhook address on the Alerts page first." };
    }
    const signals = cleanSignals(data.signals);
    if (data.kind !== "ratio_move" && !signals.length) {
      return { ok: false, error: `Pick between 1 and ${MAX_ALERT_SIGNALS} indicators.` };
    }
    // Stored in one fixed shape so the same combination can't be saved twice.
    const config =
      data.kind !== "ratio_move" ? { signals, trailingStop: stopConfig(data.trailingStop) } : { pct: data.pct };
    const { data: inserted, error } = await (context.supabase as any).from("alerts").insert({
      user_id: context.userId,
      token_a: data.kind === "trending_runner" ? "trending:leader" : data.tokenA,
      token_b: data.tokenB,
      symbol_a: data.kind === "trending_runner" ? "RUNNER" : data.symbolA,
      symbol_b: data.symbolB,
      timeframe: data.timeframe,
      kind: data.kind,
      config,
      notify_email: data.notifyEmail,
      notify_telegram: data.notifyTelegram,
      notify_email_address: data.notifyEmail ? data.notifyEmailAddress : null,
      notify_webhook: data.notifyWebhook,
    }).select("id").single();
    if (error) {
      if ((error as any).code === "23505") {
        return { ok: false, error: "You already have that exact alert." };
      }
      return { ok: false, error: error.message };
    }
    return { ok: true, id: String(inserted.id) };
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
        webhook: z.boolean().default(false),
        emailTo: z.string().trim().email().max(200).nullable().default(null),
      })
      .parse(d),
  )
  .handler(
    async ({
      data,
      context,
    }): Promise<{ ok: boolean; results: Array<{ channel: string; ok: boolean; detail: string | null }> }> => {
      if (!data.email && !data.telegram && !data.webhook) return { ok: false, results: [] };
      const { isMember } = await import("./auth.server");
      if (!(await isMember(context.userId))) return { ok: false, results: [] };
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { deliver } = await import("./notify.server");
      const { testPayload } = await import("./alert-webhook");
      const results = await deliver(supabaseAdmin as any, {
        userId: context.userId,
        alertId: null,
        message:
          "Test notification from TrenchView. If you can read this, your alerts will reach you.",
        email: data.email,
        telegram: data.telegram,
        emailTo: data.email ? data.emailTo : null,
        webhook: data.webhook,
        payload: testPayload(crypto.randomUUID(), new Date().toISOString(), "https://trenchview.app/app"),
        subject: "TrenchView test notification",
      });
      return { ok: results.every((r) => r.ok), results };
    },
  );

/** The signed-in member's webhook address; the signing secret is never sent back. */
export const getWebhook = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<WebhookInfo> => {
    const { data } = await (context.supabase as any)
      .from("alert_webhooks")
      .select("url,has_secret")
      .eq("user_id", context.userId)
      .maybeSingle();
    return data ? { url: data.url as string, hasSecret: Boolean(data.has_secret) } : null;
  });

/** Saves the webhook address. A blank secret keeps the one already saved; `clearSecret` removes it. */
export const saveWebhook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        url: z.string().trim().min(1).max(500),
        secret: z.string().trim().min(8).max(200).nullable().default(null),
        clearSecret: z.boolean().default(false),
      })
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<{ ok: boolean; error?: string }> => {
    const { isMember } = await import("./auth.server");
    if (!(await isMember(context.userId))) return { ok: false, error: "Alerts are a member feature." };
    const checked = checkWebhookUrl(data.url);
    if (!checked.ok) return { ok: false, error: checked.error };
    const db = context.supabase as any;
    const { data: existing } = await db
      .from("alert_webhooks")
      .select("user_id")
      .eq("user_id", context.userId)
      .maybeSingle();
    const secretChange = data.secret ? { secret: data.secret } : data.clearSecret ? { secret: null } : {};
    const { error } = existing
      ? await db
          .from("alert_webhooks")
          .update({ url: checked.url, updated_at: new Date().toISOString(), ...secretChange })
          .eq("user_id", context.userId)
      : await db.from("alert_webhooks").insert({ user_id: context.userId, url: checked.url, secret: data.secret });
    return error ? { ok: false, error: "Could not save that webhook address." } : { ok: true };
  });

/** Removes the webhook address and stops webhook delivery on the member's alerts. */
export const removeWebhook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ok: boolean }> => {
    const db = context.supabase as any;
    await db.from("alert_webhooks").delete().eq("user_id", context.userId);
    await db.from("alerts").update({ notify_webhook: false }).eq("user_id", context.userId).eq("notify_webhook", true);
    return { ok: true };
  });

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
