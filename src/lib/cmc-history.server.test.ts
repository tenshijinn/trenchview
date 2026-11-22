import { expect, test, vi } from "vitest";
import { fetchExactCmcHistory } from "./cmc-history.server";

test("AMD xStock cannot cache the default Bitcoin feed", async () => {
  const request = vi.fn().mockResolvedValue({ data: [{ id: 1, slug: "bitcoin" }] });
  await expect(fetchExactCmcHistory("amd-xstock", "730", request)).rejects.toThrow("No exact backup");
  expect(request).toHaveBeenCalledTimes(1);
});

test("synthetic assets cannot fall back to an unwrapped asset", async () => {
  const request = vi.fn().mockResolvedValue({ data: [{ id: 123, slug: "amd" }] });
  await expect(fetchExactCmcHistory("amd-xstock", "730", request)).rejects.toThrow();
});

test("historical response must belong to the resolved exact asset", async () => {
  const request = vi.fn().mockResolvedValueOnce({ data: [{ id: 123, slug: "amd-xstock" }] })
    .mockResolvedValueOnce({ data: { id: 1, quotes: [] } });
  await expect(fetchExactCmcHistory("amd-xstock", "730", request)).rejects.toThrow("does not match");
});

test("matching backup retains actual AMD price and timestamp", async () => {
  const request = vi.fn().mockResolvedValueOnce({ data: [{ id: 123, slug: "amd-xstock" }] })
    .mockResolvedValueOnce({ data: { id: 123, quotes: [{ timestamp: "2026-11-22T00:24:00Z", quote: { USD: { price: 440, volume_24h: 500000 } } }] } });
  const history = await fetchExactCmcHistory("amd-xstock", "730", request);
  expect(history.prices).toEqual([[Date.parse("2026-11-22T00:24:00Z"), 440]]);
  expect(request.mock.calls[1]?.[0]).toContain("historical?id=123&");
});