/**
 * One place for sending alert notifications, used by both the 5-minute job and
 * the "send test" button on the alerts page, so both behave identically.
 */

export type SendResult = { ok: boolean; detail: string | null };

export async function sendEmail(
  to: string,
  subject: string,
  text: string,
): Promise<SendResult> {
  const key = process.env["RESEND_API_KEY"];
  const from = process.env["ALERTS_FROM_EMAIL"];
  if (!key) return { ok: false, detail: "Email sending key is not configured." };
  if (!from) return { ok: false, detail: "No sender address is configured." };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to, subject, text }),
    });
    if (res.ok) return { ok: true, detail: null };
    return { ok: false, detail: `Email provider said: ${(await res.text()).slice(0, 300)}` };
  } catch (e) {
    return { ok: false, detail: `Email could not be sent: ${String(e).slice(0, 200)}` };
  }
}

export async function sendTelegram(chatId: string, text: string): Promise<SendResult> {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) return { ok: false, detail: "Telegram bot is not configured." };
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
    });
    if (res.ok) return { ok: true, detail: null };
    return { ok: false, detail: `Telegram said: ${(await res.text()).slice(0, 300)}` };
  } catch (e) {
    return { ok: false, detail: `Telegram message failed: ${String(e).slice(0, 200)}` };
  }
}

/** Posts a signal document to the member's webhook, signed when they saved a secret. */
export async function sendWebhook(
  rawUrl: string,
  secret: string | null,
  payload: { id: string; timestamp: string },
): Promise<SendResult> {
  const { checkWebhookUrl, webhookHeaders } = await import("./alert-webhook");
  const checked = checkWebhookUrl(rawUrl);
  if (!checked.ok) return { ok: false, detail: checked.error };
  const body = JSON.stringify(payload);
  try {
    const res = await fetch(checked.url, {
      method: "POST",
      headers: await webhookHeaders(payload, body, secret),
      body,
      // Never follow a redirect: the saved address is the only one that was checked.
      redirect: "manual",
      signal: AbortSignal.timeout(6000),
    });
    if (res.status >= 200 && res.status < 300) return { ok: true, detail: null };
    return { ok: false, detail: `Your webhook answered with status ${res.status}.` };
  } catch (e) {
    const timedOut = e instanceof Error && e.name === "TimeoutError";
    return { ok: false, detail: timedOut ? "Your webhook did not answer within 6 seconds." : "Your webhook could not be reached." };
  }
}

/** Resolves the Telegram chat for a user, honouring the mute switch. */
export async function telegramTarget(
  db: any,
  userId: string,
): Promise<{ chatId: string | null; muted: boolean }> {
  const { data } = await db
    .from("telegram_links")
    .select("chat_id,muted")
    .eq("user_id", userId)
    .maybeSingle();
  return { chatId: data?.chat_id ?? null, muted: Boolean(data?.muted) };
}

/** Sends to the chosen channels and records each attempt. */
export async function deliver(
  db: any,
  opts: {
    userId: string;
    alertId: string | null;
    message: string;
    email: boolean;
    telegram: boolean;
    subject?: string;
    /** Overrides the account email when the alert names its own address. */
    emailTo?: string | null;
    webhook?: boolean;
    /** The signal document posted to the webhook. */
    payload?: { id: string; timestamp: string };
  },
): Promise<Array<{ channel: string; ok: boolean; detail: string | null }>> {
  const out: Array<{ channel: string; ok: boolean; detail: string | null }> = [];

  if (opts.email) {
    let address = opts.emailTo?.trim() || null;
    if (!address) {
      const { data: userRes } = await db.auth.admin.getUserById(opts.userId);
      address = (userRes?.user?.email as string | undefined) ?? null;
    }
    const res = address
      ? await sendEmail(address, opts.subject ?? "TrenchView signal", opts.message)
      : { ok: false, detail: "No email address on this account." };
    out.push({ channel: "email", ...res });
  }

  if (opts.telegram) {
    const { chatId, muted } = await telegramTarget(db, opts.userId);
    const res: SendResult = muted
      ? { ok: false, detail: "Telegram delivery is muted — send /unmute to the bot." }
      : chatId
        ? await sendTelegram(chatId, opts.message)
        : { ok: false, detail: "Telegram is not linked yet." };
    out.push({ channel: "telegram", ...res });
  }

  if (opts.webhook) {
    const { data } = await db.from("alert_webhooks").select("url,secret").eq("user_id", opts.userId).maybeSingle();
    const res: SendResult = !data?.url
      ? { ok: false, detail: "No webhook address is saved yet." }
      : opts.payload
        ? await sendWebhook(data.url, data.secret ?? null, opts.payload)
        : { ok: false, detail: "Nothing to send." };
    out.push({ channel: "webhook", ...res });
  }

  if (out.length) {
    await db.from("alert_deliveries").insert(
      out.map((r) => ({
        alert_id: opts.alertId,
        user_id: opts.userId,
        channel: r.channel,
        message: opts.message,
        ok: r.ok,
        detail: r.detail,
      })),
    );
  }
  return out;
}
