import { beforeEach, describe, expect, it, vi } from "vitest";

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }));
vi.mock("@/lib/auth.server", () => ({ isOwnerEmail: (email: string | undefined) => email === "wayneanthony.d@gmail.com" }));
vi.mock("./feature-shot-pointers", () => ({ SHOT_POINTERS: [["vwap-01.jpg.asset.json", "/image/vwap.jpg"]] }));

import { loadOwnerScreenshots } from "./gallery.server";

beforeEach(() => vi.clearAllMocks());

describe("owner screenshot collection", () => {
  it("returns the screenshot collection for the verified owner", async () => {
    getUser.mockResolvedValue({ data: { user: { email: "wayneanthony.d@gmail.com" } }, error: null });
    expect(await loadOwnerScreenshots({ getUser })).toEqual([{ name: "vwap-01.jpg", topic: "vwap", url: "/image/vwap.jpg" }]);
    expect(getUser).toHaveBeenCalledOnce();
  });
  it("denies a different signed-in account", async () => {
    getUser.mockResolvedValue({ data: { user: { email: "member@example.com" } }, error: null });
    await expect(loadOwnerScreenshots({ getUser })).rejects.toThrow("Owner access required");
  });
  it("denies a missing or invalid verified session", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: new Error("Invalid session") });
    await expect(loadOwnerScreenshots({ getUser })).rejects.toThrow("Owner access required");
  });
});