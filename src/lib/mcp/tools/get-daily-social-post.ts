import { ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { defineAppTool } from "../app-context";
import { supabaseAnon } from "../supabase";
import { isOwnerEmail, resolveToken } from "../tokens";
import { buildPost, dayNumber, pairFacts } from "@/lib/social/post";
import { freshFeaturedIds, loadPair, pickPair } from "@/lib/social/pair-data";
import { cardUrl } from "@/lib/social/card-sign";

const SITE = "https://trenchview.app";

// Private to the owner: hidden from every other caller's tool list and refused
// again in the handler. Never list it in the public overview or instructions.
export default defineAppTool({
  name: "get_daily_social_post",
  title: "Get today's social post",
  description:
    "Owner only. Returns today's ready-to-post TrenchView tweet (always lowercase) with a chart image link. The format and topic rotate daily; pass `variation` for an alternative.",
  inputSchema: {
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .describe("UTC date (YYYY-MM-DD) to generate for. Defaults to today."),
    variation: z.number().int().min(0).max(500).default(0).describe("0 for the day's main post; raise it for alternatives."),
    token_a: z.string().min(1).max(80).optional().describe("Optional token to feature, with token_b."),
    token_b: z.string().min(1).max(80).optional().describe("Optional token to price token_a in."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  enabled: ({ appContext }) => appContext.isOwner,
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated() || !isOwnerEmail(ctx.getUserEmail())) {
      throw new ToolError("This tool is not available for this account.");
    }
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
    const mediaUrl =
      facts && ids && secret ? await cardUrl(SITE, secret, ids[0], ids[1], Math.floor(now.getTime() / 1000)) : null;
    const chartUrl = ids && facts ? `${SITE}/app?a=${encodeURIComponent(ids[0])}&b=${encodeURIComponent(ids[1])}` : `${SITE}/app`;

    const text =
      `TWEET:\n${post.tweet}` +
      (post.thread.length ? `\n\nTHREAD REPLIES (post in order, each replying to the one before):\n${post.thread.join("\n---\n")}` : "") +
      `\n\nIMAGE (attach to the first tweet): ${mediaUrl ?? "none today, post text only"}` +
      "\n\nPost the text exactly as written: keep it lowercase and do not add hashtags or emojis.";
    return {
      content: [{ type: "text", text }],
      structuredContent: {
        tweet: post.tweet,
        thread: post.thread,
        media_url: mediaUrl,
        chart_url: chartUrl,
        template: post.template,
        topic: post.topic,
        characters: post.characters,
        pair: facts ? `$${facts.a}/$${facts.b}` : null,
        data_as_of: facts ? new Date(facts.asOf * 1000).toISOString() : null,
      },
    };
  },
});
