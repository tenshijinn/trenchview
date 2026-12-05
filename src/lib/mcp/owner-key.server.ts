// Private MCP endpoint for the owner's own headless agent, which cannot complete
// a browser sign-in. It serves only the owner's social post tool and only to a
// caller presenting the owner's key; everyone else gets a 404.
import { defineMcp, defineTool } from "@lovable.dev/mcp-js";
import { createTanStackMcpHandler } from "@lovable.dev/mcp-js/stacks/tanstack";
import { DAILY_SOCIAL_POST_DESCRIPTION, dailySocialPostInput, dailySocialPostResult } from "./daily-social-post";

const MIN_KEY_LENGTH = 32;
const encoder = new TextEncoder();

async function sha256(value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}

/** True only when the request carries exactly the configured owner key. */
export async function hasOwnerKey(request: Request, configuredKey: string | undefined): Promise<boolean> {
  const key = configuredKey?.trim() ?? "";
  if (key.length < MIN_KEY_LENGTH) return false;
  const match = /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") ?? "");
  const presented = match?.[1];
  if (!presented) return false;
  // Compare digests so the check takes the same time whatever was presented.
  const [a, b] = await Promise.all([sha256(presented), sha256(key)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

// Deliberately not exported: this server has no sign-in of its own, so it must
// only ever be reached through `handleOwnerKeyMcp`, which checks the key first.
const ownerMcp = defineMcp({
  name: "trenchview-owner",
  title: "TrenchView",
  version: "0.1.0",
  instructions:
    "Private TrenchView feed for the owner's posting agent. Call `get_daily_social_post` with no arguments at the scheduled posting times. Attach the returned image and post text exactly as written. If the tool returns an error, skip posting and retry later; never reuse an old post.",
  tools: [
    defineTool({
      name: "get_daily_social_post",
      title: "Get today's social post",
      description: DAILY_SOCIAL_POST_DESCRIPTION,
      inputSchema: dailySocialPostInput,
      annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      handler: (input) => dailySocialPostResult(input),
    }),
  ],
});

const serve = createTanStackMcpHandler(ownerMcp, { trustForwardedHost: true, trustForwardedProto: true });

export async function handleOwnerKeyMcp(request: Request): Promise<Response> {
  if (!(await hasOwnerKey(request, process.env["OWNER_AGENT_KEY"]))) {
    return new Response("Not found", { status: 404 });
  }
  return serve({ request });
}
