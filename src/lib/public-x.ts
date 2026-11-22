import { decodeHTML } from "entities";
import { tweetIdFromUrl } from "./community";

export function tweetPublishedAt(id: string): string {
  if (!/^\d{10,20}$/.test(id)) throw new Error("Invalid X post ID.");
  const ms = Number((BigInt(id) >> 22n) + 1288834974657n);
  if (!Number.isSafeInteger(ms) || ms > Date.now() + 60000) throw new Error("The post has an invalid publication time.");
  return new Date(ms).toISOString();
}

export function parsePublicPost(raw: unknown, id: string) {
  if (!raw || typeof raw !== "object" || !("html" in raw) || !("author_url" in raw) || !("url" in raw)) throw new Error("Couldn't verify that public X post.");
  if (typeof raw.html !== "string" || typeof raw.author_url !== "string" || typeof raw.url !== "string" || tweetIdFromUrl(raw.url) !== id) throw new Error("X returned a different or incomplete post.");
  const author = new URL(raw.author_url);
  const handle = author.pathname.match(/^\/([a-zA-Z0-9_]{1,15})\/?$/)?.[1];
  if (author.protocol !== "https:" || !["x.com", "twitter.com", "www.x.com", "www.twitter.com"].includes(author.hostname) || !handle) throw new Error("Couldn't verify the post's author.");
  // Only the post paragraph, never the attribution or embedded scripts. Render as text, not HTML.
  const paragraph = raw.html.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i)?.[1];
  if (!paragraph) throw new Error("X didn't return the public post's text.");
  const text = decodeHTML(paragraph.replace(/<br\s*\/?\s*>/gi, "\n").replace(/<[^>]*>/g, "")).trim();
  if (!text) throw new Error("X didn't return the public post's text.");
  return { id, text, handle, created_at: tweetPublishedAt(id) };
}

export async function fetchPublicPost(id: string, postUrl: string) {
  tweetPublishedAt(id);
  if (tweetIdFromUrl(postUrl) !== id) throw new Error("The post link doesn't match its ID.");
  const source = new URL(postUrl);
  source.search = "";
  source.hash = "";
  const url = new URL("https://publish.x.com/oembed");
  url.searchParams.set("url", source.href);
  url.searchParams.set("omit_script", "true");
  url.searchParams.set("dnt", "true");
  const response = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(15000) });
  if (!response.ok) {
    const detail = await response.text();
    console.error(`Public X verification failed [${response.status}]: ${detail}`);
    throw new Error(`Public X verification failed (${response.status}). The post must be public and available for embedding; please retry if X is temporarily unavailable.`);
  }
  return parsePublicPost(await response.json(), id);
}