import { afterEach, expect, test, vi } from "vitest";
import { fetchCallToken } from "./call-token.server";
afterEach(() => vi.unstubAllGlobals());
test("searched AMD xStock is resolved by exact ID and cached without a trending rank", async () => {
  const request = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "amd-xstock", symbol: "AMDx", name: "AMD xStock", image: { large: "https://example.com/amd.png" } })));
  vi.stubGlobal("fetch", request);
  const token = await fetchCallToken("amd-xstock");
  expect(token.id).toBe("amd-xstock");
  expect(token.symbol).toBe("AMDX");
  expect(token.rank).toBeNull();
  const url = new URL(String(request.mock.calls[0]?.[0]));
  expect(url.pathname).toBe("/api/v3/coins/amd-xstock");
});
test("provider cannot substitute a different synthetic asset", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "amd", symbol: "AMD", name: "AMD" }))));
  await expect(fetchCallToken("amd-xstock")).rejects.toThrow();
});