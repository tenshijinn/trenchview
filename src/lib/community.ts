/** Cashtags are exact, case-insensitive matches; wrapped assets stay distinct. */
export function containsPair(text: string, a: string, b: string): boolean {
  const tags = new Set(Array.from(text.matchAll(/\$([a-z0-9]+(?:[._-][a-z0-9]+)*)/gi), m => m[1]?.toUpperCase()));
  return tags.has(a.toUpperCase()) && tags.has(b.toUpperCase());
}

export function tweetIdFromUrl(value: string): string {
  const url = new URL(value);
  if (url.protocol !== "https:" || !["x.com", "www.x.com", "twitter.com", "www.twitter.com"].includes(url.hostname)) throw new Error("Paste a public X post link.");
  const match = url.pathname.match(/^\/(?:[a-zA-Z0-9_]+|i\/web)\/status\/(\d+)\/?$/);
  if (!match?.[1]) throw new Error("That link is not an X post.");
  return match[1];
}

export function candleTimeForPost(seconds: number, bucket: number): number {
  return Math.floor(seconds / bucket) * bucket;
}

/** Return is A relative to B, or the inverse when the caller backs B. */
export function callReturn(entry: number | null, current: number | undefined, backingB = false): number | null {
  if (entry == null || !current || entry <= 0 || current <= 0) return null;
  return ((backingB ? entry / current : current / entry) - 1) * 100;
}

export function priorPrice(points: [number, number][], atMs: number): [number, number] | null {
  let best: [number, number] | null = null;
  for (const point of points) {
    if (point[0] <= atMs && point[1] > 0 && (!best || point[0] > best[0])) best = point;
  }
  // Never substitute a later price, nor claim 5-minute accuracy from daily data.
  return best && atMs - best[0] <= 300_000 ? best : null;
}

export type ChartCall = {
  id: string; user_id: string; tweet_id: string; tweet_url: string;
  author_id: string; author_handle: string; text: string; posted_at: string;
  token_a: string; token_b: string; symbol_a: string; symbol_b: string;
  ratio_at_call: number | null; price_sample_at: string | null; backing_b: boolean;
};