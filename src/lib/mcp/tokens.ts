import { ToolError, type ToolContext } from "@lovable.dev/mcp-js";
import { supabaseAnon, supabaseForUser } from "./supabase";

export type ResolvedToken = { id: string; symbol: string; name: string };

/** Finds a cached token by id, ticker or name. */
export async function resolveToken(
  supabase: ReturnType<typeof supabaseAnon>,
  query: string,
): Promise<ResolvedToken | null> {
  const q = query.trim();
  const { data } = await supabase
    .from("market_tokens")
    .select("id,symbol,name,market_cap")
    .or(`id.eq.${q.toLowerCase()},symbol.ilike.${q},name.ilike.${q}`)
    .order("market_cap", { ascending: false, nullsFirst: false })
    .limit(1);
  return ((data ?? [])[0] as ResolvedToken | undefined) ?? null;
}

/** Accounts that always have full access (owner testing accounts). */
const OWNER_EMAILS = ["wayneanthony.d@gmail.com"];

export function isOwnerEmail(email: string | null | undefined): boolean {
  return Boolean(email && OWNER_EMAILS.includes(email.trim().toLowerCase()));
}

/** True when the signed-in user has an unexpired membership. */
export async function hasMembership(
  supabase: ReturnType<typeof supabaseAnon>,
): Promise<boolean> {
  const { data } = await supabase
    .from("subscriptions")
    .select("id")
    .in("status", ["active", "trialing", "past_due"])
    .gt("current_period_end", new Date().toISOString())
    .limit(1);
  return Array.isArray(data) && data.length > 0;
}

/**
 * Every MCP tool is a member feature: requires a signed-in account with an
 * active membership (or an owner account). Returns a member-scoped client.
 */
export async function requireMember(ctx: ToolContext) {
  if (!ctx.isAuthenticated()) {
    throw new ToolError("Sign in to TrenchorsView to use these tools.");
  }
  const supabase = supabaseForUser(ctx);
  if (isOwnerEmail(ctx.getUserEmail())) return supabase;
  if (!(await hasMembership(supabase))) {
    throw new ToolError(
      "TrenchorsView AI assistant access is a member feature — subscribe at /pricing ($15/month) to use these tools.",
    );
  }
  return supabase;
}
