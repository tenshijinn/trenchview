import { describe, expect, it } from "vitest";
import { agentKeyPreview, bearerAgentKey, generateAgentKey, hashAgentKey, isAgentKey } from "./agent-key";

const request = (auth?: string) =>
  new Request("https://trenchview.app/mcp", { method: "POST", headers: auth ? { authorization: auth } : {} });

describe("personal agent keys", () => {
  it("generates distinct tv_ keys that pass the shape check", () => {
    const a = generateAgentKey();
    const b = generateAgentKey();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^tv_[A-Za-z0-9_-]{43}$/);
    expect(isAgentKey(a)).toBe(true);
  });

  it("stores a 64-character fingerprint, never the key", async () => {
    const key = generateAgentKey();
    const hash = await hashAgentKey(key);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain(key.slice(3));
    expect(await hashAgentKey(key)).toBe(hash);
  });

  it("previews a key without revealing its middle", () => {
    const key = generateAgentKey();
    expect(agentKeyPreview(key)).toHaveLength(12);
    expect(key).not.toContain(agentKeyPreview(key));
  });

  it("only treats a well-formed tv_ bearer as a personal key", () => {
    const key = generateAgentKey();
    expect(bearerAgentKey(request(`Bearer ${key}`))).toBe(key);
    expect(bearerAgentKey(request(key))).toBeNull();
    expect(bearerAgentKey(request("Bearer eyJhbGciOiJIUzI1NiJ9.e30.sig"))).toBeNull();
    expect(bearerAgentKey(request(`Bearer ${key}x`))).toBeNull();
    expect(bearerAgentKey(request("Bearer tv_short"))).toBeNull();
    expect(bearerAgentKey(request())).toBeNull();
  });
});
