// Personal API keys for chat-based agents that cannot complete a browser
// sign-in. Client-safe: only key shape, generation and fingerprinting.

export const AGENT_KEY_PREFIX = "tv_";
const KEY_BODY = /^[A-Za-z0-9_-]{43}$/;

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** A new key carrying 256 bits of randomness. Call inside a handler only. */
export function generateAgentKey(): string {
  return AGENT_KEY_PREFIX + base64Url(crypto.getRandomValues(new Uint8Array(32)));
}

export function isAgentKey(value: string): boolean {
  return value.startsWith(AGENT_KEY_PREFIX) && KEY_BODY.test(value.slice(AGENT_KEY_PREFIX.length));
}

/** The SHA-256 fingerprint stored instead of the key itself. */
export async function hashAgentKey(key: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Short, non-secret label that lets the owner tell their keys apart. */
export function agentKeyPreview(key: string): string {
  return `${key.slice(0, 7)}…${key.slice(-4)}`;
}

/** The personal key in a request's bearer header, or null for anything else (OAuth tokens included). */
export function bearerAgentKey(request: Request): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") ?? "");
  const presented = match?.[1];
  return presented && isAgentKey(presented) ? presented : null;
}
