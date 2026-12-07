import { defineAppTool } from "../app-context";
import { z } from "zod";
import { supabaseAnon } from "../supabase";
import { requireMember } from "../member-access";

export default defineAppTool({
  name: "list_top_gainers",
  title: "List top 24h gainers",
  description:
    "List the tokens with the biggest 24h gains on TrenchView, ranked strongest first. Members only.",
  inputSchema: {
    limit: z.number().int().min(1).max(50).default(10).describe("How many tokens to return."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ limit }, ctx) => {
    await requireMember(ctx);
    const supabase = supabaseAnon();
    const { data, error } = await supabase
      .from("market_tokens")
      .select("id,symbol,name,chg_24h,market_cap,total_volume,rank")
      .not("rank", "is", null)
      .order("rank", { ascending: true })
      .limit(limit ?? 10);
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    const rows = (data ?? []) as Array<{ symbol: string; name: string; chg_24h: number | null }>;
    const text = rows.length
      ? rows
          .map((r, i) => `${i + 1}. $${r.symbol} (${r.name}) ${(r.chg_24h ?? 0).toFixed(2)}% 24h`)
          .join("\n")
      : "No market data cached yet.";
    return { content: [{ type: "text", text }], structuredContent: { tokens: rows } };
  },
});
