/** Server-only: import only inside server-function handlers or server helpers. */
function requireApiKey(): string {
  const key = process.env['LOVABLE_API_KEY'];
  if (!key) throw new Error("X connection service is not configured.");
  return key;
}
export interface AppUserOAuthAuthorizeParams {
  gatewayBaseUrl: string; connectorId: string; appUserId: string;
  clientAPIKey: string; returnUrl: string; credentialsConfiguration?: Record<string, unknown>;
}
export async function authorizeAppUserOAuth(params: AppUserOAuthAuthorizeParams) {
  const res = await fetch(`${params.gatewayBaseUrl}/api/v1/app-users/oauth2/authorize`, {
    method: "POST", headers: { Authorization: `Bearer ${requireApiKey()}`, "Content-Type": "application/json", "X-Client-Api-Key": params.clientAPIKey },
    body: JSON.stringify({ connector_id: params.connectorId, app_user_id: params.appUserId, return_url: params.returnUrl, credentials_configuration: params.credentialsConfiguration }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`X connection failed (${res.status}): ${text}`);
  const body = JSON.parse(text) as { authorization_url?: string; session_id?: string };
  if (!body.authorization_url) throw new Error("Missing X authorization URL.");
  return { authorizationUrl: body.authorization_url, sessionId: body.session_id ?? "" };
}
export interface CallAsAppUserParams {
  gatewayBaseUrl: string; connectionAPIKey: string; connectorId: string;
  path: string; init?: RequestInit; requiredScopes?: string[];
}
export async function callAsAppUser({ gatewayBaseUrl, connectionAPIKey, connectorId, path, init, requiredScopes }: CallAsAppUserParams): Promise<Response> {
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${requireApiKey()}`);
  headers.set("X-Connection-Api-Key", connectionAPIKey);
  if (requiredScopes?.length) headers.set("X-Lovable-Required-Scopes", requiredScopes.join(" "));
  return fetch(`${gatewayBaseUrl}/${connectorId}${path.startsWith("/") ? path : `/${path}`}`, { ...init, headers });
}
export async function appUserReconnectRequired(res: Response): Promise<boolean> {
  if (res.status !== 401) return false;
  const body = await res.clone().json().catch(() => null) as { type?: unknown } | null;
  return typeof body?.type === "string" && body.type.startsWith("credential_");
}
export async function exchangeAppUserOAuthCode(gatewayBaseUrl: string, code: string) {
  const res = await fetch(`${gatewayBaseUrl}/api/v1/app-users/oauth2/exchange`, {
    method: "POST", headers: { Authorization: `Bearer ${requireApiKey()}`, "Content-Type": "application/json" }, body: JSON.stringify({ code }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`X connection exchange failed (${res.status}): ${text}`);
  const body = JSON.parse(text) as { api_key?: string; connector_id?: string };
  if (!body.api_key || !body.connector_id) throw new Error("X connection exchange was incomplete.");
  return { connectionAPIKey: body.api_key, connectorId: body.connector_id };
}
export async function disconnectAppUser({ gatewayBaseUrl, connectionAPIKey, connectorId }: { gatewayBaseUrl: string; connectionAPIKey: string; connectorId: string }) {
  const res = await fetch(`${gatewayBaseUrl}/api/v1/app-users/connection`, {
    method: "DELETE", headers: { Authorization: `Bearer ${requireApiKey()}`, "X-Connection-Api-Key": connectionAPIKey, "Content-Type": "application/json" }, body: JSON.stringify({ connector_id: connectorId }),
  });
  if (!res.ok) throw new Error(`X disconnect failed (${res.status}): ${await res.text()}`);
}