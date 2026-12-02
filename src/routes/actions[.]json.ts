import { createFileRoute } from "@tanstack/react-router";

// Lets Blink clients map TrenchView links to its Solana Actions.
const body = { rules: [{ pathPattern: "/api/public/actions/**", apiPath: "/api/public/actions/**" }] };
const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };

export const Route = createFileRoute("/actions.json")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers }),
      GET: async () => Response.json(body, { headers }),
    },
  },
});
