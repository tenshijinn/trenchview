import { counted, endpointOf } from "./api-usage.server";

/** Standard credentials first; only an authentication rejection permits the extended-key retry. */
export async function coinGeckoRequest(path: string, options: { signal?: AbortSignal } = {}): Promise<Response> {
  const pro = process.env["COINGECKO_PRO_API_KEY"];
  const key = pro || process.env["COINGECKO_API_KEY"];
  const extended = process.env["COINGECKO_DEEP_API_KEY"];
  const run = (paid: boolean, credential: string | undefined, provider: string) => {
    const headers: Record<string, string> = {
      accept: "application/json",
      "user-agent": "Mozilla/5.0 (compatible; TrenchView/1.0)",
    };
    if (credential) headers[paid ? "x-cg-pro-api-key" : "x-cg-demo-api-key"] = credential;
    return counted(provider, endpointOf(path), () => fetch(
      `https://${paid ? "pro-api" : "api"}.coingecko.com/api/v3${path}`,
      { ...options, headers },
    ), [404]);
  };
  const response = await run(Boolean(pro), key, "coingecko");
  if (response.status !== 401 || !extended || extended === key) return response;
  await response.body?.cancel();
  return run(true, extended, "coingecko-analyst");
}