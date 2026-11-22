import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { containsPair, tweetIdFromUrl, callQueryFilters, type ChartCall } from "./community";

const pairInput = z.object({ a: z.string().min(1).max(200), b: z.string().min(1).max(200) });

export const listChartCalls = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ a: z.string().max(200), b: z.string().max(200), scope: z.enum(["pair", "all"]).default("pair"), community: z.boolean().default(false), before: z.string().datetime().optional() }))
  .handler(async ({ data, context }): Promise<{ calls: ChartCall[]; followed: string[]; next: string | null }> => {
    let query = context.supabase.from("chart_calls").select("*").order("created_at", { ascending: false }).order("id", { ascending: false }).limit(51);
    for (const [column, value] of callQueryFilters(data.scope, data.a, data.b, context.userId, data.community)) query = query.eq(column, value);
    if (data.before) query = query.lt("created_at", data.before);
    const [rows, follows] = await Promise.all([query, context.supabase.from("call_follows").select("author_id")]);
    if (rows.error || follows.error) throw new Error("Couldn't load community posts.");
    const all = rows.data ?? [];
    const last = all[49];
    return { calls: all.slice(0, 50), followed: (follows.data ?? []).map(f => f.author_id), next: all.length > 50 && last ? last.created_at : null };
  });

export const importChartCall = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(pairInput.extend({ url: z.string().url().max(2048) }))
  .handler(async ({ data, context }) => {
    const { requireCallMember } = await import("./x.server");
    await requireCallMember(context.userId);
    const tweetId = tweetIdFromUrl(data.url);
    const { resolveCallPair, saveVerifiedCall } = await import("./community.server");
    const pair = await resolveCallPair(data.a, data.b);
    return saveVerifiedCall(context.userId, tweetId, pair, data.url);
  });

export const publishChartCall = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(pairInput.extend({ text: z.string().min(1).max(280), image: z.string().max(6_900_000).optional() }))
  .handler(async ({ data, context }) => {
    const { requireCallMember, xProfile, xRequest } = await import("./x.server");
    await requireCallMember(context.userId);
    const { resolveCallPair, saveVerifiedCall } = await import("./community.server");
    const pair = await resolveCallPair(data.a, data.b);
    if (!containsPair(data.text, pair.a.symbol, pair.b.symbol)) throw new Error(`Include both $${pair.a.symbol} and $${pair.b.symbol}.`);
    const profile = await xProfile(context.userId);
    let mediaId: string | undefined;
    if (data.image) {
      if (!data.image.startsWith("data:image/png;base64,")) throw new Error("Attach a PNG chart image.");
      const media = await xRequest(context.userId, "/media/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ media: data.image.slice(22), media_category: "tweet_image" }) }) as { data?: { id?: string; media_id?: string } };
      mediaId = media.data?.id ?? media.data?.media_id;
      if (!mediaId) throw new Error("X did not accept the chart image.");
    }
    const post = await xRequest(context.userId, "/tweets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: data.text, ...(mediaId ? { media: { media_ids: [mediaId] } } : {}) }) }) as { data?: { id: string } };
    if (!post.data?.id) throw new Error("X did not confirm the post.");
    const url = `https://x.com/${profile.username}/status/${post.data.id}`;
    try { return { call: await saveVerifiedCall(context.userId, post.data.id, pair, url), url, warning: "" }; }
    catch { return { call: null, url, warning: "Posted on X, but the pin couldn't be saved. Import this link to retry without posting again." }; }
  });

export const removeChartCall = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ data, context }) => {
  const { error } = await context.supabase.from("chart_calls").delete().eq("id", data.id).eq("user_id", context.userId);
  if (error) throw new Error("Couldn't remove this pin.");
  return { ok: true };
});
export const followCallAuthor = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(z.object({ authorId: z.string().regex(/^(?:\d+|x:[a-z0-9_]{1,15})$/).max(40), follow: z.boolean() })).handler(async ({ data, context }) => {
  const { requireCallMember } = await import("./x.server");
  await requireCallMember(context.userId);
  const result = data.follow ? await context.supabase.from("call_follows").upsert({ user_id: context.userId, author_id: data.authorId }) : await context.supabase.from("call_follows").delete().eq("user_id", context.userId).eq("author_id", data.authorId);
  if (result.error) throw new Error("Couldn't update followed calls.");
  return { ok: true };
});