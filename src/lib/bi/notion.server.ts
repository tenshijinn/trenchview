// Minimal Notion client for the business reports, routed through the Lovable connector gateway.
const GATEWAY = "https://connector-gateway.lovable.dev/notion/v1";
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class NotionError extends Error {
  constructor(readonly status: number, detail: string) {
    super(`Notion request failed [${status}]: ${detail}`);
  }
}

/** One Notion call. Rate limits and temporary provider failures are retried with a growing pause. */
export async function notion<T = any>(method: "GET" | "POST" | "PATCH", path: string, body?: unknown): Promise<T> {
  const gatewayKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["NOTION_API_KEY"];
  if (!gatewayKey || !connectionKey) throw new Error("Notion is not connected.");
  let last: NotionError | null = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(GATEWAY + path, {
      method,
      headers: {
        Authorization: `Bearer ${gatewayKey}`,
        "X-Connection-Api-Key": connectionKey,
        "Notion-Version": "2025-09-03",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(20_000),
    });
    if (res.ok) return (await res.json()) as T;
    const detail = (await res.text()).slice(0, 400);
    last = new NotionError(res.status, detail);
    if (res.status !== 429 && res.status < 500) break;
    const retryAfter = Number(res.headers.get("retry-after"));
    await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 10) * 1000 : 800 * 2 ** attempt);
  }
  throw last ?? new Error("Notion request failed.");
}
