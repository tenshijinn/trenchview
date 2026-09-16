import { createFileRoute } from "@tanstack/react-router";

/**
 * Telegram bot endpoint. Users message the bot with the short code shown on
 * the alerts page; we store their chat id against that code so alerts can be
 * delivered. Telegram authenticates itself with the secret-token header.
 */
async function handleUpdate(update: any): Promise<void> {
  const message = update?.message ?? update?.edited_message;
  const chatId = message?.chat?.id;
  const text: string = String(message?.text ?? "").trim();
  if (!chatId || !text) return;

  const token = process.env["TELEGRAM_BOT_TOKEN"];
  const reply = async (body: string) => {
    if (!token) return;
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: body }),
    });
  };

  const code = text.replace(/^\/start\s*/i, "").trim().toUpperCase();
  if (!/^[A-Z0-9]{4,10}$/.test(code)) {
    await reply("Send the linking code shown on your TrenchingView alerts page.");
    return;
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await (supabaseAdmin as any)
    .from("telegram_links")
    .update({ chat_id: String(chatId), linked_at: new Date().toISOString() })
    .eq("code", code)
    .select("user_id");

  if (error || !data?.length) {
    await reply("That code wasn’t recognised. Check the alerts page for a fresh one.");
    return;
  }
  await reply("Linked. You’ll get your TrenchingView signal alerts here.");
}

export const Route = createFileRoute("/api/public/telegram/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["TELEGRAM_WEBHOOK_SECRET"];
        if (
          !secret ||
          request.headers.get("x-telegram-bot-api-secret-token") !== secret
        ) {
          return new Response("Unauthorized", { status: 401 });
        }
        try {
          await handleUpdate(await request.json());
        } catch (e) {
          console.error("telegram update failed", e);
        }
        return Response.json({ ok: true });
      },

      // One-time registration: called with the cron secret to point the bot at
      // this endpoint.
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const cron = process.env["ALERTS_CRON_SECRET"];
        if (!cron || url.searchParams.get("secret") !== cron) {
          return new Response("Unauthorized", { status: 401 });
        }
        const token = process.env["TELEGRAM_BOT_TOKEN"];
        const hook = process.env["TELEGRAM_WEBHOOK_SECRET"];
        if (!token || !hook) return Response.json({ ok: false, error: "Bot not configured" });
        const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            url: `${url.origin}/api/public/telegram/webhook`,
            secret_token: hook,
            allowed_updates: ["message"],
          }),
        });
        return Response.json(await res.json());
      },
    },
  },
});
