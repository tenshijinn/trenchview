import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/oauth/x/return")({
  server: { handlers: { GET: ({ request }) => {
    const url = new URL(request.url);
    const success = url.searchParams.get("success") === "true" && url.searchParams.get("connector_id") === "x";
    const code = url.searchParams.get("code");
    const result = { type: success && code ? "xOAuthComplete" : "xOAuthFailed", connectorId: "x", code: success ? code : null, state: url.searchParams.get("state") };
    const json = JSON.stringify(result).replace(/</g, "\\u003c");
    // No account data or credential is read here. Only the signed-in opener exchanges the one-time code.
    return new Response(`<!doctype html><html><head><title>X connection — TrenchView</title></head><body><p>${success && code ? "Connected to X. You can return to TrenchView." : "X connection was not completed. Please try again."}</p><script>const result=${json};if(window.opener)window.opener.postMessage(result,window.location.origin);window.close();</script></body></html>`, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  } } },
});