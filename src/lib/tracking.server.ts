import { counted } from "./api-usage.server";
import type { WalletBalance } from "./tracking";

const CG_PRO = "https://pro-api.coingecko.com/api/v3";
const TTL = 15 * 60 * 1000;
type Entry = { ts: number; balances: WalletBalance[]; totalUsd: number };
const cache = new Map<string, Entry>();
const inflight = new Map<string, Promise<Entry | null>>();

type RawBalance = {
  address?: string | null; token_type?: string | null; symbol?: string | null; decimals?: number | null;
  coingecko_coin_id?: string | null; balance?: string | null; balance_raw?: string | null; value_usd?: string | null;
};
type RawWallet = { data?: { attributes?: { total_value_usd?: string | null; balances?: RawBalance[] } } };

const num = (v: unknown) => {
  const n = typeof v === "string" || typeof v === "number" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

/**
 * A wallet's largest Solana holdings (top 100 by USD value, dust excluded) from CoinGecko's on-chain wallet data.
 * Needs the Analyst-tier key; returns null when the provider is unavailable so callers can show nothing rather than guess.
 */
export async function walletBalances(address: string): Promise<Entry | null> {
  const hit = cache.get(address);
  if (hit && Date.now() - hit.ts < TTL) return hit;
  const pending = inflight.get(address);
  if (pending) return pending;
  const key = process.env["COINGECKO_DEEP_API_KEY"];
  if (!key) return null;
  const task = (async (): Promise<Entry | null> => {
    try {
      const res = await counted("coingecko-analyst", "onchain/wallets/:id/balances", () => fetch(`${CG_PRO}/onchain/wallets/${encodeURIComponent(address)}/balances?networks=solana&per_page=100&value_usd_min=1`, {
        headers: { accept: "application/json", "user-agent": "Mozilla/5.0 (compatible; TrenchView/1.0)", "x-cg-pro-api-key": key },
        signal: AbortSignal.timeout(12_000),
      }));
      if (!res.ok) {
        console.error("walletBalances failed", res.status);
        return hit ?? null;
      }
      const attrs = ((await res.json()) as RawWallet).data?.attributes;
      const balances = (attrs?.balances ?? []).map((b): WalletBalance => {
        const raw = num(b.balance_raw);
        return {
          mint: b.token_type === "native" ? null : b.address ?? null,
          coinId: b.coingecko_coin_id ?? null,
          symbol: b.symbol ?? "",
          balance: num(b.balance) ?? (raw !== null && typeof b.decimals === "number" ? raw / 10 ** b.decimals : null),
          valueUsd: num(b.value_usd),
        };
      });
      const entry = { ts: Date.now(), balances, totalUsd: num(attrs?.total_value_usd) ?? 0 };
      cache.set(address, entry);
      return entry;
    } catch (error) {
      console.error("walletBalances failed", error);
      return hit ?? null;
    }
  })().finally(() => inflight.delete(address));
  inflight.set(address, task);
  return task;
}
