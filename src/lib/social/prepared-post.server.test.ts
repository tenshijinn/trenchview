import { afterEach, describe, expect, it, vi } from "vitest";
import { sealPreparation } from "./preparation-crypto";

const { from, query } = vi.hoisted(() => {
  const query = { select: vi.fn(), eq: vi.fn(), limit: vi.fn(), maybeSingle: vi.fn() };
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.limit.mockReturnValue(query);
  return { from: vi.fn(() => query), query };
});
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from } }));
vi.mock("../mcp/supabase", () => ({ supabaseAnon: () => { throw new Error("Private posts must not use public reads"); } }));

import { preparationContext, readPreparedPost } from "./prepared-post.server";

afterEach(() => { vi.clearAllMocks(); vi.unstubAllEnvs(); });

describe("private scheduled preparation reads", () => {
  it("reads and decrypts only today's due slot with the server client", async () => {
    vi.stubEnv("SOCIAL_CARD_SECRET", "test-private-preparation-secret");
    const payload = {
      content: [{ type: "text", text: "test post" }],
      structuredContent: {
        tweet: "test post", thread: [], media_url: null, media_kind: null,
        chart_url: "https://trenchview.app/app", template: "test", topic: "test",
        characters: 9, pair: null, data_as_of: null,
        prepared_at: "2026-12-05T17:50:00Z", scheduled_slot: "chart",
      },
    };
    const envelope = await sealPreparation("test-private-preparation-secret", preparationContext("2026-12-05", "chart"), payload);
    query.maybeSingle.mockResolvedValueOnce({ data: { envelope }, error: null });
    expect(await readPreparedPost(new Date("2026-12-05T18:00:00Z"))).toEqual(payload);
    expect(from).toHaveBeenCalledWith("social_post_preparations");
    expect(query.select).toHaveBeenCalledWith("envelope");
    expect(query.eq).toHaveBeenCalledWith("post_date", "2026-12-05");
    expect(query.eq).toHaveBeenCalledWith("slot", "chart");
    expect(query.limit).toHaveBeenCalledWith(1);
  });

  it("fails closed when private access is denied", async () => {
    query.maybeSingle.mockResolvedValueOnce({ data: null, error: { message: "internal detail" } });
    await expect(readPreparedPost(new Date("2026-12-05T13:00:00Z"))).rejects.toThrow("The scheduled post could not be read.");
  });
});