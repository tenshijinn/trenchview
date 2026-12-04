import { afterEach, describe, expect, it } from "vitest";
import { handleOwnerKeyMcp, hasOwnerKey } from "./owner-key.server";

const KEY = "test-owner-key-0123456789-abcdefghijklmnop";
const URL_ = "https://trenchview.app/api/public/owner/mcp";

function rpc(method: string, auth?: string) {
  return new Request(URL_, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...(auth ? { authorization: auth } : {}),
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: {} }),
  });
}

afterEach(() => {
  delete process.env["OWNER_AGENT_KEY"];
});

describe("owner agent key", () => {
  it("accepts only the exact configured key", async () => {
    expect(await hasOwnerKey(rpc("tools/list", `Bearer ${KEY}`), KEY)).toBe(true);
    expect(await hasOwnerKey(rpc("tools/list", `Bearer ${KEY}x`), KEY)).toBe(false);
    expect(await hasOwnerKey(rpc("tools/list", `Bearer ${KEY.slice(0, -1)}`), KEY)).toBe(false);
    expect(await hasOwnerKey(rpc("tools/list"), KEY)).toBe(false);
    expect(await hasOwnerKey(rpc("tools/list", KEY), KEY)).toBe(false);
  });

  it("refuses everyone when no key, or a short key, is configured", async () => {
    expect(await hasOwnerKey(rpc("tools/list", "Bearer "), undefined)).toBe(false);
    expect(await hasOwnerKey(rpc("tools/list", "Bearer undefined"), undefined)).toBe(false);
    expect(await hasOwnerKey(rpc("tools/list", "Bearer short"), "short")).toBe(false);
  });

  it("answers 404 without the key and lists only the social post tool with it", async () => {
    process.env["OWNER_AGENT_KEY"] = KEY;
    expect((await handleOwnerKeyMcp(rpc("tools/list"))).status).toBe(404);
    expect((await handleOwnerKeyMcp(rpc("tools/list", "Bearer wrong-key-wrong-key-wrong-key-wrong"))).status).toBe(404);

    const res = await handleOwnerKeyMcp(rpc("tools/list", `Bearer ${KEY}`));
    expect(res.status).toBe(200);
    const text = await res.text();
    const names = [...text.matchAll(/"name":"([a-z_]+)"/g)].map((m) => m[1]);
    expect(names).toEqual(["get_daily_social_post"]);
  });
});
