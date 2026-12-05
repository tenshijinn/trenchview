import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { socialSlotAt } from "../social/schedule";

const { readPreparedPost } = vi.hoisted(() => ({ readPreparedPost: vi.fn() }));
vi.mock("../social/prepared-post.server", () => ({ readPreparedPost }));

import { dailySocialPostInput, dailySocialPostResult } from "./daily-social-post";

describe("Hermes automatic scheduled pulls", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    readPreparedPost.mockImplementation(async (now: Date) => ({
      content: [], structuredContent: { scheduled_slot: socialSlotAt(now).slot },
    }));
  });
  afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });

  it("keeps an omitted variation omitted so existing no-argument calls use saved posts", () => {
    expect(z.object(dailySocialPostInput).parse({})).toEqual({});
    expect(z.object(dailySocialPostInput).parse({ variation: 0 })).toEqual({ variation: 0 });
  });

  it("returns the feature preparation at Hermes's 13:00 UTC pull", async () => {
    vi.setSystemTime(new Date("2026-12-05T13:00:00Z"));
    const result = await dailySocialPostResult(z.object(dailySocialPostInput).parse({}));
    expect(result.structuredContent).toMatchObject({ scheduled_slot: "feature" });
    expect(readPreparedPost).toHaveBeenCalledWith(new Date("2026-12-05T13:00:00Z"));
  });

  it("returns a different chart preparation at Hermes's 18:00 UTC pull", async () => {
    vi.setSystemTime(new Date("2026-12-05T18:00:00Z"));
    const result = await dailySocialPostResult(z.object(dailySocialPostInput).parse({}));
    expect(result.structuredContent).toMatchObject({ scheduled_slot: "chart" });
    expect(readPreparedPost).toHaveBeenCalledWith(new Date("2026-12-05T18:00:00Z"));
  });

  it("does not fall back to another post if the scheduled preparation failed", async () => {
    readPreparedPost.mockRejectedValueOnce(new Error("Preparation unavailable"));
    await expect(dailySocialPostResult({})).rejects.toThrow("Preparation unavailable");
  });
});