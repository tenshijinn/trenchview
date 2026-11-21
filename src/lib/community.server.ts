import { containsPair, priorPrice, type ChartCall } from "./community";
import { xRequest } from "./x.server";

export async function resolveCallPair(a: string, b: string) {
  if (a === b) throw new Error("Choose two different assets.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("market_tokens").select("id,symbol").in("id", [a, b]);
  if (error) throw error;
  const first = data?.find(t => t.id === a), second = data?.find(t => t.id === b);
  if (!first || !second) throw new Error("These exact assets need to be available in the market list before pinning a post.");
  return { a: first, b: second };
}

async function historicalPrice(id: string, atMs: number): Promise<[number, number] | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const day = Math.floor(atMs / 86400000) * 86400000;
  const days = `call:${day}`;
  const { data: cached } = await supabaseAdmin.from("market_series").select("points").eq("token_id", id).eq("days", days).maybeSingle();
  if (cached) return priorPrice(cached.points as [number, number][], atMs);
  const key = process.env['COINGECKO_PRO_API_KEY'] || process.env['COINGECKO_API_KEY'];
  const pro = Boolean(process.env['COINGECKO_PRO_API_KEY']);
  const headers: Record<string, string> = { accept: "application/json" };
  if (key) headers[pro ? "x-cg-pro-api-key" : "x-cg-demo-api-key"] = key;
  const response = await fetch(`https://${pro ? "pro-api" : "api"}.coingecko.com/api/v3/coins/${encodeURIComponent(id)}/market_chart/range?vs_currency=usd&from=${day / 1000 - 300}&to=${Math.min(day / 1000 + 86400, Math.floor(Date.now() / 1000))}`, { headers });
  if (!response.ok) { console.warn(`Call history unavailable [${response.status}] for ${id}`); return null; }
  const raw = await response.json() as { prices?: [number, number][] };
  const points = raw.prices ?? [];
  // Historical ranges are immutable. This avoids repeated provider calls for the same date.
  if (day + 86400000 < Date.now()) await supabaseAdmin.from("market_series").upsert({ token_id: id, days, points }, { onConflict: "token_id,days" });
  return priorPrice(points, atMs);
}

export async function saveVerifiedCall(userId: string, tweetId: string, pair: Awaited<ReturnType<typeof resolveCallPair>>, backingB: boolean): Promise<ChartCall> {
  const result = await xRequest(userId, `/tweets/${encodeURIComponent(tweetId)}?tweet.fields=created_at,author_id&expansions=author_id&user.fields=username`) as { data?: { id: string; text: string; created_at: string; author_id: string }; includes?: { users?: { id: string; username: string }[] } };
  const tweet = result.data;
  const author = result.includes?.users?.find(u => u.id === tweet?.author_id);
  if (!tweet || !author || !tweet.created_at) throw new Error("Couldn't verify that public X post.");
  if (!containsPair(tweet.text, pair.a.symbol, pair.b.symbol)) throw new Error(`Post rejected: it must contain both $${pair.a.symbol} and $${pair.b.symbol}, exactly.`);
  const at = Date.parse(tweet.created_at);
  if (!Number.isFinite(at) || at > Date.now() + 60000) throw new Error("The post has an invalid publication time.");
  const [pa, pb] = await Promise.all([historicalPrice(pair.a.id, at).catch(() => null), historicalPrice(pair.b.id, at).catch(() => null)]);
  const ratio = pa && pb ? pa[1] / pb[1] : null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: existing, error: readError } = await supabaseAdmin.from("chart_calls").select("*").eq("user_id", userId).eq("tweet_id", tweet.id).eq("token_a", pair.a.id).eq("token_b", pair.b.id).maybeSingle();
  if (readError) throw readError;
  if (existing) return existing;
  const { data, error } = await supabaseAdmin.from("chart_calls").insert({ user_id: userId, tweet_id: tweet.id, tweet_url: `https://x.com/${author.username}/status/${tweet.id}`, author_id: author.id, author_handle: author.username, text: tweet.text, posted_at: tweet.created_at, token_a: pair.a.id, token_b: pair.b.id, symbol_a: pair.a.symbol, symbol_b: pair.b.symbol, backing_b: backingB, ratio_at_call: ratio, price_sample_at: pa && pb ? new Date(Math.min(pa[0], pb[0])).toISOString() : null }).select("*").single();
  if (error || !data) throw new Error("Couldn't save the pin. Your X post is unchanged.");
  return data;
}