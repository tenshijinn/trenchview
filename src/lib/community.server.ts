import { priorPrice, callPriceWindow, type ChartCall } from "./community";
import { fetchPublicPost } from "./public-x";
import { fetchCallToken } from "./call-token.server";
import { hyperliquidMarkets, hyperliquidRange } from "./hyperliquid.server";

export async function resolveCallPair(a: string, b: string) {
  if (a === b) throw new Error("Choose two different assets.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("market_tokens").select("id,symbol").in("id", [a, b]);
  if (error) throw error;
  const resolve = async (id: string) => {
    const existing = data?.find(t => t.id === id);
    if (existing) return existing;
    const token = await fetchCallToken(id);
    // Ignore duplicates without overwriting an independently refreshed gainer rank.
    const saved = await supabaseAdmin.from("market_tokens").upsert(token, { onConflict: "id", ignoreDuplicates: true });
    if (saved.error) throw new Error("Couldn't cache the chart asset. Please retry.");
    return { id: token.id, symbol: token.symbol };
  };
  const [first, second] = await Promise.all([resolve(a), resolve(b)]);
  return { a: first, b: second };
}

async function historicalPrice(id: string, atMs: number): Promise<[number, number] | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // A short window keeps the provider on 5-minute samples; a whole day is downsampled to hourly.
  const window = callPriceWindow(atMs, Date.now());
  const days = `call-v2:${window.hour}`;
  const { data: cached } = await supabaseAdmin.from("market_series").select("points").eq("token_id", id).eq("days", days).maybeSingle();
  if (cached) return priorPrice(cached.points as [number, number][], atMs);
  if (id.startsWith("hl:")) {
    const asset = (await hyperliquidMarkets()).find(token => token.id === id);
    if (!asset) return null;
    const series = await hyperliquidRange(asset.coin, atMs - 600000, atMs);
    return priorPrice(series.prices, atMs);
  }
  const key = process.env['COINGECKO_PRO_API_KEY'] || process.env['COINGECKO_API_KEY'];
  const pro = Boolean(process.env['COINGECKO_PRO_API_KEY']);
  const headers: Record<string, string> = { accept: "application/json" };
  if (key) headers[pro ? "x-cg-pro-api-key" : "x-cg-demo-api-key"] = key;
  const response = await fetch(`https://${pro ? "pro-api" : "api"}.coingecko.com/api/v3/coins/${encodeURIComponent(id)}/market_chart/range?vs_currency=usd&from=${window.from}&to=${window.to}`, { headers });
  if (!response.ok) { console.warn(`Call history unavailable [${response.status}] for ${id}`); return null; }
  const raw = await response.json() as { prices?: [number, number][] };
  const points = raw.prices ?? [];
  // Historical ranges are immutable. This avoids repeated provider calls for the same date.
  if (window.settled) await supabaseAdmin.from("market_series").upsert({ token_id: id, days, points }, { onConflict: "token_id,days" });
  return priorPrice(points, atMs);
}

export async function saveVerifiedCall(userId: string, tweetId: string, pair: Awaited<ReturnType<typeof resolveCallPair>>, postUrl: string): Promise<ChartCall> {
  const tweet = await fetchPublicPost(tweetId, postUrl);
  const at = Date.parse(tweet.created_at);
  if (!Number.isFinite(at) || at > Date.now() + 60000) throw new Error("The post has an invalid publication time.");
  const [pa, pb] = await Promise.all([historicalPrice(pair.a.id, at).catch(() => null), historicalPrice(pair.b.id, at).catch(() => null)]);
  const ratio = pa && pb ? pa[1] / pb[1] : null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: existing, error: readError } = await supabaseAdmin.from("chart_calls").select("*").eq("user_id", userId).eq("tweet_id", tweet.id).eq("token_a", pair.a.id).eq("token_b", pair.b.id).maybeSingle();
  if (readError) throw readError;
  if (existing) return existing;
  // Public embeds provide a handle, not a numeric account ID. Reuse a known ID when available.
  const knownAuthor = await supabaseAdmin.from("chart_calls").select("author_id").ilike("author_handle", tweet.handle.replace(/_/g, "\\_")).limit(1).maybeSingle();
  if (knownAuthor.error) throw new Error("Couldn't resolve the post author. Please retry.");
  const authorId = knownAuthor.data?.author_id ?? `x:${tweet.handle.toLowerCase()}`;
  const { data, error } = await supabaseAdmin.from("chart_calls").insert({ user_id: userId, tweet_id: tweet.id, tweet_url: `https://x.com/${tweet.handle}/status/${tweet.id}`, author_id: authorId, author_handle: tweet.handle, text: tweet.text, posted_at: tweet.created_at, token_a: pair.a.id, token_b: pair.b.id, symbol_a: pair.a.symbol, symbol_b: pair.b.symbol, backing_b: false, ratio_at_call: ratio, price_sample_at: pa && pb ? new Date(Math.min(pa[0], pb[0])).toISOString() : null }).select("*").single();
  if (error || !data) throw new Error("Couldn't save the pin. Your X post is unchanged.");
  return data;
}