import { callAsAppUser, appUserReconnectRequired } from "@/integrations/lovable/appUserConnector";
import { getConnectionKeyForUser } from "./appUserConnections.server";

export const X_SCOPES = ["users.read", "tweet.read", "tweet.write", "media.write", "offline.access"];
export const X_GATEWAY = "https://connector-gateway.lovable.dev";
export async function requireCallMember(userId: string) {
  const { isMember } = await import("./auth.server");
  if (!(await isMember(userId))) throw new Error("Sign in with a TrenchView membership to share calls.");
}
export async function xRequest(userId: string, path: string, init?: RequestInit): Promise<unknown> {
  const connectionAPIKey = await getConnectionKeyForUser(userId, "x");
  if (!connectionAPIKey) throw new Error("Connect your X account first.");
  const response = await callAsAppUser({ gatewayBaseUrl: X_GATEWAY, connectorId: "x", connectionAPIKey, path, requiredScopes: X_SCOPES, ...(init ? { init } : {}) });
  if (await appUserReconnectRequired(response)) throw new Error("Reconnect your X account to renew access.");
  const body = await response.text();
  if (!response.ok) {
    console.error(`X request failed [${response.status}]: ${body}`);
    let detail = "";
    try { const error = JSON.parse(body) as { detail?: string; title?: string }; detail = error.detail ?? error.title ?? ""; } catch { /* non-JSON failure */ }
    throw new Error(`X request failed (${response.status})${detail ? `: ${detail.slice(0, 300)}` : ". Check your X API access and retry."}`);
  }
  return JSON.parse(body);
}
export async function xProfile(userId: string) {
  const response = await xRequest(userId, "/users/me?user.fields=username") as { data?: { id: string; username: string } };
  if (!response.data) throw new Error("X did not return an account profile.");
  return response.data;
}