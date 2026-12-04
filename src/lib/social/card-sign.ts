// Signed, expiring links for the private social chart card. Only the owner's
// MCP tool mints them, so the image route is useless without a valid link.
const encoder = new TextEncoder();

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
  return Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("");
}

const message = (a: string, b: string, exp: number) => `social-card|${a}|${b}|${exp}`;

export function signCard(secret: string, a: string, b: string, exp: number): Promise<string> {
  return hmacHex(secret, message(a, b, exp));
}

/** True only for an unexpired link carrying the signature for exactly this pair. */
export async function verifyCard(secret: string, a: string, b: string, exp: number, sig: string, nowSec: number): Promise<boolean> {
  if (!secret || !Number.isInteger(exp) || exp < nowSec) return false;
  const expected = await hmacHex(secret, message(a, b, exp));
  if (expected.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}

export const CARD_LINK_TTL_SEC = 14 * 86_400;

export async function cardUrl(origin: string, secret: string, a: string, b: string, nowSec: number): Promise<string> {
  const exp = nowSec + CARD_LINK_TTL_SEC;
  const sig = await signCard(secret, a, b, exp);
  const q = new URLSearchParams({ a, b, exp: String(exp), sig });
  return `${origin}/api/public/social/card?${q.toString()}`;
}
