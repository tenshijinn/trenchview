import { createFileRoute } from "@tanstack/react-router";

// The owner's posting agent connects here with a permanent key instead of a
// browser sign-in. The key is checked before anything else; without it this
// path answers 404, the same as a page that does not exist.
export const Route = createFileRoute("/api/public/owner/mcp")({
  server: {
    handlers: {
      ANY: async ({ request }) => {
        const { handleOwnerKeyMcp } = await import("@/lib/mcp/owner-key.server");
        return handleOwnerKeyMcp(request);
      },
    },
  },
});
