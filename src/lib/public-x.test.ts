import { afterEach, expect, test, vi } from "vitest";
import { fetchPublicPost, parsePublicPost, tweetPublishedAt } from "./public-x";
import { containsPair } from "./community";

const id = "2124297857054265499";
const post = {
  url: `https://x.com/WayneAnthonyD/status/${id}`,
  author_url: "https://x.com/WayneAnthonyD",
  html: '<blockquote><p>The Nvidia&#39;s Jensen and AMD CEOs Lisa Su are cousins.<br>I&#39;m calling it now: <a href="https://x.com/search?q=%24AMDx">$AMDx</a> / <a>$NVDAX</a> will steadily pull away another 15%</p>&mdash; author $FAKE</blockquote>',
};
afterEach(() => vi.unstubAllGlobals());

test("real post ID provides exact verified publication time", () => {
  expect(tweetPublishedAt(id)).toBe("2026-11-22T00:24:11.324Z");
});
test("embed decoding preserves AMDx and NVDAX without merging wrappers or attribution", () => {
  const result = parsePublicPost(post, id);
  expect(result.text).toBe("The Nvidia's Jensen and AMD CEOs Lisa Su are cousins.\nI'm calling it now: $AMDx / $NVDAX will steadily pull away another 15%");
  expect(result.handle).toBe("WayneAnthonyD");
  expect(containsPair(result.text, "AMDX", "NVDAX")).toBe(true);
  expect(containsPair(result.text, "AMD", "NVDAX")).toBe(false);
  expect(containsPair(result.text, "FAKE", "NVDAX")).toBe(false);
});
test("a different post or unverified author is rejected", () => {
  expect(() => parsePublicPost({ ...post, url: "https://x.com/me/status/12345" }, id)).toThrow();
  expect(() => parsePublicPost({ ...post, author_url: "https://evil.example/me" }, id)).toThrow();
});
test("verification uses only the free public endpoint and strips tracking parameters", async () => {
  const request = vi.fn().mockResolvedValue(new Response(JSON.stringify(post)));
  vi.stubGlobal("fetch", request);
  const result = await fetchPublicPost(id, `${post.url}?a=tracking&s=20`);
  const called = request.mock.calls[0]?.[0];
  expect(called).toBeInstanceOf(URL);
  const url = new URL(String(called));
  expect(url.origin).toBe("https://publish.x.com");
  expect(url.searchParams.get("url")).toBe(post.url);
  expect(result.created_at).toBe("2026-11-22T00:24:11.324Z");
});
test("private or unavailable posts never fall back to paid X reads", async () => {
  const request = vi.fn().mockResolvedValue(new Response("Not found", { status: 404 }));
  vi.stubGlobal("fetch", request);
  await expect(fetchPublicPost(id, post.url)).rejects.toThrow("404");
  expect(request).toHaveBeenCalledTimes(1);
});