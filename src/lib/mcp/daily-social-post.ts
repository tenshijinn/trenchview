import { ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseAnon } from "./supabase";
import { resolveToken } from "./tokens";
import { buildPost, dayNumber, pairFacts } from "@/lib/social/post";
import { freshFeaturedIds, loadPair, pickPair } from "@/lib/social/pair-data";
import { cardUrl } from "@/lib/social/card-sign";
import { shotFor } from "@/lib/social/feature-shots";

const SITE = "https://trenchview.app";

export const DAILY_SOCIAL_POST_DESCRIPTION =
  "Owner only. Returns today's ready-to-post TrenchView tweet (always lowercase) with an image link: a product screenshot for feature posts, a chart card for live-number posts. The format and topic rotate daily; pass `variation` for an alternative.";

export const dailySocialPostInput = {
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .describe("UTC date (YYYY-MM-DD) to generate for. Defaults to today."),
  variation: z.number().int().min(0).max(500).default(0).describe("0 for the day's main post; raise it for alternatives."),
  token_a: z.string().min(1).max(80).optional().describe("Optional token to feature, with token_b."),
  token_b: z.string().min(1).max(80).optional().describe("Optional token to price token_a in."),
};

export interface DailySocialPostInput {
  date?: string | undefined;
  variation?: number | undefined;
  token_a?: string | undefined;
  token_b?: string | undefined;
}

/**
 * Builds the owner's daily post. Callers must have verified the owner first:
 * this function performs no identity check of its own.
 */
export async function dailySocialPostResult(input: DailySocialPostInput) {
  const now = new Date();
  const date = input.date ? new Date(`${input.date}T00:00:00Z`) : now;
  if (Number.isNaN(date.getTime())) throw new ToolError("Invalid date; expected YYYY-MM-DD.");
  const day = dayNumber(date);
  const variation = input.variation ?? 0;
  const db = supabaseAnon();

  let ids: [string, string] | null = null;
  if (input.token_a || input.token_b) {
    if (!input.token_a || !input.token_b) throw new ToolError("Pass both token_a and token_b, or neither.");
    const [a, b] = await Promise.all([resolveToken(db, input.token_a), resolveToken(db, input.token_b)]);
    if (!a) throw new ToolError(`Unknown token: ${input.token_a}`);
    if (!b) throw new ToolError(`Unknown token: ${input.token_b}`);
    if (a.id === b.id) throw new ToolError("Pick two different tokens.");
    ids = [a.id, b.id];
  } else {
    ids = pickPair(await freshFeaturedIds(db, now), day, variation);
  }

  const pair = ids ? await loadPair(db, ids[0], ids[1]) : null;
  let facts = pair ? pairFacts(pair.symbolA, pair.symbolB, pair.candles) : null;
  // Never quote numbers from stale history as if they were current.
  if (facts && now.getTime() / 1000 - facts.asOf > 3 * 86_400) facts = null;
  if (!facts && input.token_a) {
    throw new ToolError("No recent daily price history for that pair. Open it on TrenchView once, then retry.");
  }

  const post = buildPost(day, variation, facts);
  const secret = process.env["SOCIAL_CARD_SECRET"];
  // Feature posts carry a screenshot of that feature; posts quoting live pair
  // numbers carry the chart card drawn from the same candles.
  const shot = post.topic === "live-pair" ? null : shotFor(post.topic, day, variation);
  const card =
    !shot && facts && ids && secret ? await cardUrl(SITE, secret, ids[0], ids[1], Math.floor(now.getTime() / 1000)) : null;
  const mediaUrl = shot ? `${SITE}${shot}` : card;
  const chartUrl = ids && facts ? `${SITE}/app?a=${encodeURIComponent(ids[0])}&b=${encodeURIComponent(ids[1])}` : `${SITE}/app`;

  const text =
    `TWEET:\n${post.tweet}` +
    (post.thread.length ? `\n\nTHREAD REPLIES (post in order, each replying to the one before):\n${post.thread.join("\n---\n")}` : "") +
    `\n\nIMAGE (attach to the first tweet): ${mediaUrl ?? "none today, post text only"}` +
    "\n\nPost the text exactly as written: keep it lowercase and do not add hashtags or emojis.";
  return {
    content: [{ type: "text" as const, text }],
    structuredContent: {
      tweet: post.tweet,
      thread: post.thread,
      media_url: mediaUrl,
      media_kind: shot ? "feature-screenshot" : card ? "chart-card" : null,
      chart_url: chartUrl,
      template: post.template,
      topic: post.topic,
      characters: post.characters,
      pair: facts ? `$${facts.a}/$${facts.b}` : null,
      data_as_of: facts ? new Date(facts.asOf * 1000).toISOString() : null,
    },
  };
}
