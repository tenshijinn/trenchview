import { ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { openPreparation } from "./preparation-crypto";
import { socialSlotAt, type SocialSlot } from "./schedule";

const preparedResult = z.object({
  content: z.array(z.object({ type: z.literal("text"), text: z.string() })),
  structuredContent: z.object({
    tweet: z.string(), thread: z.array(z.string()), media_url: z.string().nullable(),
    media_kind: z.enum(["feature-screenshot", "chart-card"]).nullable(),
    chart_url: z.string(), template: z.string(), topic: z.string(), characters: z.number(),
    pair: z.string().nullable(), data_as_of: z.string().nullable(),
    prepared_at: z.string(), scheduled_slot: z.enum(["feature", "chart"]),
  }),
});

export const preparationContext = (date: string, slot: SocialSlot) => `social-preparation-v1|${date}|${slot}`;

/** Only call after verifying the owner; preparations are server-only data. */
export async function readPreparedPost(now: Date) {
  const { date, slot } = socialSlotAt(now);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("social_post_preparations")
    .select("envelope").eq("post_date", date).eq("slot", slot).limit(1).maybeSingle();
  if (error) throw new ToolError("The scheduled post could not be read. Do not reuse an old post; retry later.");
  if (!data) throw new ToolError(`The ${slot} post for ${date} is not ready. Do not post old content; retry later.`);
  const secret = process.env["SOCIAL_CARD_SECRET"];
  if (!secret) throw new ToolError("Social post preparation is not configured.");
  const decoded = preparedResult.safeParse(await openPreparation(secret, preparationContext(date, slot), data.envelope));
  if (!decoded.success || decoded.data.structuredContent.scheduled_slot !== slot) {
    throw new ToolError("The scheduled post is invalid. Do not post it; retry later.");
  }
  return decoded.data;
}