import { beforeEach, expect, test, vi } from "vitest";
const mocks = vi.hoisted(() => ({ read: vi.fn(), save: vi.fn(), fetch: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: () => ({ select: () => ({ in: mocks.read }), upsert: mocks.save }) } }));
vi.mock("./call-token.server", () => ({ fetchCallToken: mocks.fetch }));
import { resolveCallPair } from "./community.server";
beforeEach(() => vi.resetAllMocks());
test("missing searched asset is cached by its own ID without overwriting existing ranks", async () => {
  mocks.read.mockResolvedValue({ data: [{ id: "nvidia-xstock", symbol: "NVDAX" }], error: null });
  const token = { id: "amd-xstock", symbol: "AMDX", name: "AMD xStock", rank: null };
  mocks.fetch.mockResolvedValue(token);
  mocks.save.mockResolvedValue({ error: null });
  expect(await resolveCallPair("amd-xstock", "nvidia-xstock")).toEqual({ a: { id: "amd-xstock", symbol: "AMDX" }, b: { id: "nvidia-xstock", symbol: "NVDAX" } });
  expect(mocks.fetch).toHaveBeenCalledWith("amd-xstock");
  expect(mocks.save).toHaveBeenCalledWith(token, { onConflict: "id", ignoreDuplicates: true });
});
test("cached chart pair does not make any provider requests", async () => {
  mocks.read.mockResolvedValue({ data: [{ id: "amd-xstock", symbol: "AMDX" }, { id: "nvidia-xstock", symbol: "NVDAX" }], error: null });
  await resolveCallPair("amd-xstock", "nvidia-xstock");
  expect(mocks.fetch).not.toHaveBeenCalled();
  expect(mocks.save).not.toHaveBeenCalled();
});