import { expect, test, vi } from "vitest";
vi.mock("./auth.server", () => ({ isMember: vi.fn() }));
import { isMember } from "./auth.server";
import { requireCallMember } from "./x.server";

test("non-members cannot publish or import chart calls", async () => {
  vi.mocked(isMember).mockResolvedValue(false);
  await expect(requireCallMember("free-user")).rejects.toThrow("membership");
});
test("entitled accounts can publish or import chart calls", async () => {
  vi.mocked(isMember).mockResolvedValue(true);
  await expect(requireCallMember("member-user")).resolves.toBeUndefined();
});