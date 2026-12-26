import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { coinGeckoRequest } from "./coingecko-request.server";

vi.mock("./api-usage.server", () => ({
  endpointOf: (path: string) => path,
  counted: (_provider: string, _item: string, run: () => Promise<Response>) => run(),
}));

beforeEach(() => {
  vi.stubEnv("COINGECKO_PRO_API_KEY", "test-standard");
  vi.stubEnv("COINGECKO_DEEP_API_KEY", "test-extended");
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("temporary CoinGecko credential fallback", () => {
  it("retries a standard 401 using the extended key on the identical endpoint", async () => {
    const request = vi.fn().mockResolvedValueOnce(new Response(null, { status: 401 })).mockResolvedValueOnce(new Response("{}"));
    vi.stubGlobal("fetch", request);
    const path = "/coins/meta-2-2/market_chart?vs_currency=usd&days=30";
    expect((await coinGeckoRequest(path)).status).toBe(200);
    expect(request).toHaveBeenCalledTimes(2);
    expect(request.mock.calls[0]?.[0]).toBe(`https://pro-api.coingecko.com/api/v3${path}`);
    expect(request.mock.calls[1]?.[0]).toBe(request.mock.calls[0]?.[0]);
    expect(request.mock.calls[0]?.[1].headers["x-cg-pro-api-key"]).toBe("test-standard");
    expect(request.mock.calls[1]?.[1].headers["x-cg-pro-api-key"]).toBe("test-extended");
  });

  it("returns automatically to standard credentials on the next successful request", async () => {
    const request = vi.fn().mockResolvedValueOnce(new Response(null, { status: 401 })).mockResolvedValueOnce(new Response("{}")).mockResolvedValueOnce(new Response("{}"));
    vi.stubGlobal("fetch", request);
    await coinGeckoRequest("/ping");
    await coinGeckoRequest("/ping");
    expect(request).toHaveBeenCalledTimes(3);
    expect(request.mock.calls[2]?.[1].headers["x-cg-pro-api-key"]).toBe("test-standard");
  });

  it.each([400, 403, 404, 429, 500])("does not spend the backup key on a %i response", async (status) => {
    const request = vi.fn().mockResolvedValue(new Response(null, { status }));
    vi.stubGlobal("fetch", request);
    expect((await coinGeckoRequest("/ping")).status).toBe(status);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("does not retry when the backup key is absent", async () => {
    vi.stubEnv("COINGECKO_DEEP_API_KEY", "");
    const request = vi.fn().mockResolvedValue(new Response(null, { status: 401 }));
    vi.stubGlobal("fetch", request);
    expect((await coinGeckoRequest("/ping")).status).toBe(401);
    expect(request).toHaveBeenCalledTimes(1);
  });
});