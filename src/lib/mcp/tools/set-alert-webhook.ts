import { ToolError } from "@lovable.dev/mcp-js";
import { defineAppTool } from "../app-context";
import { z } from "zod";
import { requireMember } from "../member-access";
import { checkWebhookUrl, testPayload, webhookHeaders } from "../../alert-webhook";

export default defineAppTool({
  name: "set_alert_webhook",
  title: "Set the alert webhook",
  description:
    "Save the public https address that the signed-in account's alerts post to when they fire, so an agent is woken by a signal instead of polling. Each delivery is a JSON document with event_type \"alert\" and the pair, timeframe, signal, direction, ratio, indicators, trailing stop and backtest figures, plus `action` (BUY = swap token B into token A, SELL = swap token A back into token B) and a `trade` block naming the sell and buy tokens with their chains, contract addresses, decimals and whether it is a same-chain SWAP or a BRIDGE_AND_SWAP. With a secret, the body is signed with HMAC-SHA256 (hex) in X-Hub-Signature-256, X-Signature-256 and X-TrenchView-Signature as `sha256=<hex>` and in X-Webhook-Signature as the bare hex. A test delivery marked `test: true` is sent straight away. Turn it on per alert with `notify_webhook` in `create_alert`. Members only.",
  inputSchema: {
    url: z.string().min(1).max(500).describe("Public https address of the receiver."),
    secret: z
      .string()
      .min(8)
      .max(200)
      .optional()
      .describe("Signing secret shared with the receiver. Leave out to keep the saved one."),
    send_test: z.boolean().default(true).describe("Send a test delivery to the address now."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  handler: async ({ url, secret, send_test }, ctx) => {
    const access = await requireMember(ctx);
    const checked = checkWebhookUrl(url);
    if (!checked.ok) throw new ToolError(checked.error);
    await access.setWebhook(checked.url, secret);

    let test: { sent: boolean; ok: boolean; detail: string | null } = { sent: false, ok: false, detail: null };
    // A test can only be signed with a secret given in this call; the saved one is never readable.
    if (send_test ?? true) {
      const payload = testPayload(crypto.randomUUID(), new Date().toISOString(), "https://trenchview.app/app");
      const body = JSON.stringify(payload);
      try {
        const res = await fetch(checked.url, {
          method: "POST",
          headers: await webhookHeaders(payload, body, secret ?? null),
          body,
          redirect: "manual",
          signal: AbortSignal.any([AbortSignal.timeout(6000), ctx.signal]),
        });
        const ok = res.status >= 200 && res.status < 300;
        test = { sent: true, ok, detail: ok ? null : `The receiver answered with status ${res.status}.` };
      } catch {
        test = { sent: true, ok: false, detail: "The receiver could not be reached within 6 seconds." };
      }
    }
    const note = !test.sent
      ? ""
      : test.ok
        ? " The test delivery was accepted."
        : ` The test delivery failed: ${test.detail}${secret ? "" : " (the test was unsigned because no secret was given in this call)"}`;
    return {
      content: [{ type: "text", text: `Webhook saved: ${checked.url}.${note}` }],
      structuredContent: { url: checked.url, test },
    };
  },
});
