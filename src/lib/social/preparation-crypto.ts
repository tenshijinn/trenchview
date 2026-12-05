const encoder = new TextEncoder();

async function encryptionKey(secret: string) {
  if (!secret) throw new Error("Social preparation encryption is not configured.");
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(`social-preparation-v1|${secret}`));
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt", "decrypt"]);
}

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
function unhex(value: string) {
  if (!/^(?:[a-f0-9]{2})+$/.test(value)) throw new Error("Invalid encrypted preparation.");
  return Uint8Array.from(value.match(/../g) ?? [], (byte) => parseInt(byte, 16));
}

/** Anonymous readers can only see ciphertext, never post text or signed URLs. */
export async function sealPreparation(secret: string, context: string, payload: unknown): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: encoder.encode(context) },
    await encryptionKey(secret),
    encoder.encode(JSON.stringify(payload)),
  );
  return `v1.${hex(iv)}.${hex(new Uint8Array(data))}`;
}

export async function openPreparation(secret: string, context: string, envelope: string): Promise<unknown> {
  const [version, iv, data, extra] = envelope.split(".");
  if (version !== "v1" || !iv || !data || extra || iv.length !== 24) throw new Error("Invalid encrypted preparation.");
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: unhex(iv), additionalData: encoder.encode(context) },
    await encryptionKey(secret),
    unhex(data),
  );
  return JSON.parse(new TextDecoder().decode(plaintext));
}