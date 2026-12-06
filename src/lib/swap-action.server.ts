import { z } from "zod";

// Keyless Jupiter hosts, tried in order; an optional JUPITER_API_KEY raises the shared rate limit.
const HOSTS = ["https://lite-api.jup.ag", "https://api.jup.ag"];
export class JupiterBusyError extends Error {}

async function jupiter(path: string, init?: RequestInit): Promise<unknown> {
  const key = process.env["JUPITER_API_KEY"];
  const hosts = key ? ["https://api.jup.ag", ...HOSTS] : HOSTS;
  let last: unknown;
  let busy = false;
  for (let attempt = 0; attempt < 2; attempt++) {
    for (const [index, host] of hosts.entries()) {
      try {
        const headers = { ...(init?.headers as Record<string, string> | undefined), ...(key && index === 0 ? { "x-api-key": key } : {}) };
        const res = await fetch(host + path, { ...init, headers, signal: AbortSignal.timeout(10_000) });
        if (res.ok) return await res.json();
        last = new Error(`Jupiter ${res.status}: ${(await res.text()).slice(0, 200)}`);
        busy = res.status === 429;
        if (res.status >= 400 && res.status < 500 && !busy && res.status !== 401) throw last;
      } catch (error) {
        if (error === last) throw error;
        last = error;
      }
    }
    if (!busy) break;
    await new Promise((resolve) => setTimeout(resolve, 1200));
  }
  throw busy ? new JupiterBusyError("Jupiter rate limit") : last;
}

// Mint metadata does not change, so keep a small per-instance cache to spare Jupiter calls.
const tokenCache = new Map<string, JupiterToken>();

const tokenSchema = z.array(z.object({ id: z.string(), symbol: z.string().min(1).max(40), decimals: z.number().int().min(0).max(18), icon: z.string().nullish() }));
export type JupiterToken = { mint: string; symbol: string; decimals: number; icon: string | null };

/** Exact-mint lookup; null when Jupiter does not know the token. */
export async function jupiterToken(mint: string): Promise<JupiterToken | null> {
  const cached = tokenCache.get(mint);
  if (cached) return cached;
  const found = tokenSchema.parse(await jupiter(`/tokens/v2/search?query=${encodeURIComponent(mint)}`)).find((token) => token.id === mint);
  if (!found) return null;
  const token = { mint, symbol: found.symbol, decimals: found.decimals, icon: found.icon?.startsWith("https://") ? found.icon : null };
  if (tokenCache.size >= 500) tokenCache.clear();
  tokenCache.set(mint, token);
  return token;
}

const quoteSchema = z.object({ outAmount: z.string().regex(/^\d+$/) }).passthrough();
export async function jupiterQuote(inputMint: string, outputMint: string, units: string) {
  return quoteSchema.parse(await jupiter(`/swap/v1/quote?inputMint=${inputMint}&outputMint=${outputMint}&amount=${units}&slippageBps=100&restrictIntermediateTokens=true`));
}

/** Unsigned transaction for the user's wallet; TrenchView never signs or holds funds. */
export async function jupiterSwapTransaction(quoteResponse: unknown, account: string): Promise<string> {
  const body = {
    quoteResponse,
    userPublicKey: account,
    wrapAndUnwrapSol: true,
    dynamicComputeUnitLimit: true,
    prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 1_000_000, priorityLevel: "high" } },
  };
  const result = await jupiter("/swap/v1/swap", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return z.object({ swapTransaction: z.string().min(1) }).parse(result).swapTransaction;
}

/** Raydium's own estimate for the exact mint pair, in output base units; null when Raydium has no route. */
export async function raydiumQuote(inputMint: string, outputMint: string, units: string): Promise<string | null> {
  try {
    const res = await fetch(`https://transaction-v1.raydium.io/compute/swap-base-in?inputMint=${inputMint}&outputMint=${outputMint}&amount=${units}&slippageBps=100&txVersion=V0`, { signal: AbortSignal.timeout(8_000) });
    if (!res.ok) return null;
    const parsed = z.object({ success: z.literal(true), data: z.object({ outputAmount: z.string().regex(/^\d+$/) }) }).safeParse(await res.json());
    return parsed.success ? parsed.data.data.outputAmount : null;
  } catch {
    return null;
  }
}
