// Public, unauthenticated overview of the TrenchView MCP server.
// For agents, crawlers and humans: explains what the server is, which tools it
// exposes and how to connect, without requiring sign-in.

import { createFileRoute } from "@tanstack/react-router";
import { MCP_OVERVIEW } from "../lib/mcp/overview";

export const Route = createFileRoute("/mcp-info")({
  server: {
    handlers: {
      GET: () =>
        Response.json(MCP_OVERVIEW, {
          headers: { "cache-control": "public, max-age=300" },
        }),
    },
  },
});
