import { createFileRoute } from "@tanstack/react-router";

/** Stable public host the Telegram bot posts updates to. */
const WEBHOOK_BASE = "https://project--fb80865c-08b1-4186-bacc-e5ba31ba22eb-dev.lovable.app";

const HELP = [
  "TrenchView bot commands:",
  "/start <code> — link this chat to your account",
  "/status — membership and link status",
  "/alerts — list your active alerts",
  "/mute — pause Telegram alerts",
  "/unmute — resume Telegram alerts",
  "/unlink — disconnect this chat",
  "/help — show this list",
].join("\n");

const KIND_WORDS: Record<string, string> = {
  ema_cross: "EMA 21 / 55 cross",
  sma200: "SMA 200 cross",
  supertrend: "Supertrend",
  rsi: "RSI 14",
  macd: "MACD",
  bollinger: "Bollinger bands",
  ratio_move: "Ratio move",
};

/**
 * Telegram bot endpoint. Users link by sending the short code shown on the
 * alerts page, then can ask the bot about their alerts. Telegram authenticates
 * itself with the secret-token header.
 */
async function handleUpdate(update: any): Promise<void> {
  const message = update?.message ?? update?.edited_message;
  const chatId = message?.chat?.id;
  const raw: string = String(message?.text ?? "").trim();
  if (!chatId || !raw) return;

  const token = process.env["TELEGRAM_BOT_TOKEN"];
  const reply = async (body: string) => {
    if (!token) return;
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: body, disable_web_page_preview: true }),
    });
  };

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;

  const linkedUser = async (): Promise<string | null> => {
    const { data } = await db
      .from("telegram_links")
      .select("user_id")
      .eq("chat_id", String(chatId))
      .maybeSingle();
    return data?.user_id ?? null;
  };

  const [wordRaw, ...rest] = raw.split(/\s+/);
  const word = (wordRaw ?? "").toLowerCase();
  const arg = rest.join(" ").trim().toUpperCase();

  async function link(code: string): Promise<void> {
    if (!/^[A-Z0-9]{4,10}$/.test(code)) {
      await reply(
        "Send the linking code shown on your TrenchView alerts page, like: /start ABC123",
      );
      return;
    }
    const { data, error } = await db
      .from("telegram_links")
      .update({ chat_id: String(chatId), linked_at: new Date().toISOString(), muted: false })
      .eq("code", code)
      .select("user_id");
    if (error || !data?.length) {
      await reply("That code wasn’t recognised. Check the alerts page for a fresh one.");
      return;
    }
    await reply(`Linked. You’ll get your TrenchView signal alerts here.\n\n${HELP}`);
  }

  if (word === "/start") {
    if (arg) return void (await link(arg));
    const user = await linkedUser();
    await reply(
      user
        ? `This chat is already linked.\n\n${HELP}`
        : "Welcome to TrenchView. Open your alerts page, copy the linking code and send it here as /start YOURCODE.",
    );
    return;
  }

  if (word === "/help") return void (await reply(HELP));

  if (word === "/status") {
    const user = await linkedUser();
    if (!user) return void (await reply("This chat isn’t linked yet. Send /start YOURCODE."));
    const { isMemberForJob } = await import("@/lib/auth.server");
    const member = await isMemberForJob(user);
    const { data: link } = await db
      .from("telegram_links")
      .select("muted")
      .eq("chat_id", String(chatId))
      .maybeSingle();
    const { count } = await db
      .from("alerts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user)
      .eq("enabled", true);
    await reply(
      [
        `Linked: yes`,
        `Membership: ${member ? "active" : "not active — alerts are paused"}`,
        `Telegram delivery: ${link?.muted ? "muted" : "on"}`,
        `Active alerts: ${count ?? 0}`,
      ].join("\n"),
    );
    return;
  }

  if (word === "/alerts") {
    const user = await linkedUser();
    if (!user) return void (await reply("This chat isn’t linked yet. Send /start YOURCODE."));
    const { data } = await db
      .from("alerts")
      .select("symbol_a,symbol_b,kind,timeframe,enabled")
      .eq("user_id", user)
      .eq("enabled", true);
    const list = (data ?? []) as any[];
    await reply(
      list.length
        ? `Your alerts:\n${list
            .map(
              (a) =>
                `• $${String(a.symbol_a).toUpperCase()} / $${String(a.symbol_b).toUpperCase()} — ${
                  KIND_WORDS[a.kind] ?? a.kind
                } (${a.timeframe})`,
            )
            .join("\n")}`
        : "You have no active alerts yet.",
    );
    return;
  }

  if (word === "/mute" || word === "/unmute") {
    const user = await linkedUser();
    if (!user) return void (await reply("This chat isn’t linked yet. Send /start YOURCODE."));
    await db
      .from("telegram_links")
      .update({ muted: word === "/mute" })
      .eq("chat_id", String(chatId));
    await reply(
      word === "/mute"
        ? "Telegram alerts paused. Send /unmute to turn them back on."
        : "Telegram alerts are back on.",
    );
    return;
  }

  if (word === "/unlink") {
    const user = await linkedUser();
    if (!user) return void (await reply("This chat isn’t linked."));
    await db
      .from("telegram_links")
      .update({ chat_id: null, linked_at: null })
      .eq("chat_id", String(chatId));
    await reply("Unlinked. Send /start YOURCODE from your alerts page to link again.");
    return;
  }

  // A bare code with no command is still treated as a linking attempt.
  if (/^[A-Z0-9]{4,10}$/.test(raw.toUpperCase())) return void (await link(raw.toUpperCase()));

  await reply(`I didn’t understand that.\n\n${HELP}`);
}

export const Route = createFileRoute("/api/public/telegram/webhook")({
  staticData: { sitemap: false },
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

      // Idempotent registration: points the bot at this endpoint. Always
      // registers the same fixed URL, so it is safe to call at any time.
      GET: async () => {
        const token = process.env["TELEGRAM_BOT_TOKEN"];
        const hook = process.env["TELEGRAM_WEBHOOK_SECRET"];
        if (!token || !hook) return Response.json({ ok: false, error: "Bot not configured" });
        const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            url: `${WEBHOOK_BASE}/api/public/telegram/webhook`,
            secret_token: hook,
            allowed_updates: ["message"],
          }),
        });
        return Response.json(await res.json());
      },
    },
  },
});
