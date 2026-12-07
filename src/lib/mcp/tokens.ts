import type { supabaseAnon } from "./supabase";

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
