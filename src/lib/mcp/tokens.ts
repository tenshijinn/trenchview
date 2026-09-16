import { supabaseAnon } from "./supabase";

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
