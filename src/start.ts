import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";
import { bearerAgentKey } from "./lib/mcp/agent-key";

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Chat-based agents send a personal API key to /mcp instead of signing in.
// Those requests are answered here; everything else (OAuth included) reaches
// the generated /mcp route untouched.
const agentKeyMiddleware = createMiddleware().server(async ({ next, request }) => {
  if (new URL(request.url).pathname === "/mcp") {
    const key = bearerAgentKey(request);
    if (key) {
      const { handleAgentKeyMcp } = await import("./lib/mcp/agent-key.server");
      return handleAgentKeyMcp(request, key);
    }
  }
  return next();
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

export const startInstance = createStart(() => ({
  functionMiddleware: [attachSupabaseAuth],
  requestMiddleware: [errorMiddleware, agentKeyMiddleware, csrfMiddleware],
}));
