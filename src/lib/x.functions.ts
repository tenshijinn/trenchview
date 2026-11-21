import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const startXConnect = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { requireCallMember, X_SCOPES, X_GATEWAY } = await import("./x.server");
  await requireCallMember(context.userId);
  const clientAPIKey = process.env['X_APP_USER_CONNECTOR_CLIENT_API_KEY'];
  if (!clientAPIKey) throw new Error("X account connections are not configured yet.");
  const request = getRequest();
  const url = new URL(request.url);
  const sandboxHost = url.hostname === "localhost" ? request.headers.get("x-forwarded-host") : null;
  const returnUrl = new URL("/api/public/oauth/x/return", sandboxHost ? `https://${sandboxHost}` : url.origin);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("x_oauth_requests").insert({ user_id: context.userId }).select("state").single();
  if (error || !data) throw new Error("Couldn't start the X connection.");
  returnUrl.searchParams.set("state", data.state);
  const { authorizeAppUserOAuth } = await import("@/integrations/lovable/appUserConnector");
  return authorizeAppUserOAuth({ gatewayBaseUrl: X_GATEWAY, connectorId: "x", appUserId: context.userId, clientAPIKey, returnUrl: returnUrl.toString(), credentialsConfiguration: { scopes: X_SCOPES } });
});

export const completeXConnect = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ code: z.string().min(1).max(4096), state: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const { requireCallMember, X_GATEWAY } = await import("./x.server");
    await requireCallMember(context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: pending, error } = await supabaseAdmin.from("x_oauth_requests").delete().eq("state", data.state).eq("user_id", context.userId).gt("expires_at", new Date().toISOString()).select("state").maybeSingle();
    if (error || !pending) throw new Error("This X connection request expired. Try connecting again.");
    const { exchangeAppUserOAuthCode } = await import("@/integrations/lovable/appUserConnector");
    const result = await exchangeAppUserOAuthCode(X_GATEWAY, data.code);
    if (result.connectorId !== "x") throw new Error("Wrong account connection returned.");
    const { saveConnectionKeyForUser } = await import("./appUserConnections.server");
    await saveConnectionKeyForUser(context.userId, "x", result.connectionAPIKey);
    return { ok: true };
  });

export const getXStatus = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { getConnectionKeyForUser } = await import("./appUserConnections.server");
  if (!(await getConnectionKeyForUser(context.userId, "x"))) return { connected: false, handle: "", error: "" };
  const { xProfile } = await import("./x.server");
  try { return { connected: true, handle: (await xProfile(context.userId)).username, error: "" }; }
  catch (error) { return { connected: false, handle: "", error: error instanceof Error ? error.message : "Couldn't check X account." }; }
});

export const disconnectX = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { getConnectionKeyForUser } = await import("./appUserConnections.server");
  const connectionAPIKey = await getConnectionKeyForUser(context.userId, "x");
  if (connectionAPIKey) {
    const { disconnectAppUser } = await import("@/integrations/lovable/appUserConnector");
    await disconnectAppUser({ gatewayBaseUrl: "https://connector-gateway.lovable.dev", connectionAPIKey, connectorId: "x" });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("app_user_connections").delete().eq("user_id", context.userId).eq("connector_id", "x");
    if (error) throw error;
  }
  return { ok: true };
});