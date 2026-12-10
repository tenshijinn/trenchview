import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cgFetch } from "./market-feed.server";
import { coinGeckoId } from "./market-sources";
import { isSolanaAddress, solanaMint } from "./swap-blink";
import { walletBalances } from "./tracking.server";
import { CUSTOM_WALLET_LIMIT, DEFAULT_WALLETS, effectiveWallets, holdingOf, type Holding, type NewsItem, type SavedWallet, type TrackedWallet } from "./tracking";

const assetId = z.string().min(1).max(160).regex(/^[a-zA-Z0-9:_-]+$/);
const tokens = z.object({ tokens: z.array(assetId).max(2) });
const listing = z.object({ id: z.string(), platforms: z.record(z.string(), z.string().nullable()).optional() });

export type TrackingWallet = TrackedWallet & {
  /** Null when the wallet's holdings could not be read. */
  totalUsd: number | null;
  top: { symbol: string; valueUsd: number }[];
};
export type Tracking = {
  signedIn: boolean;
  wallets: TrackingWallet[];
  /** Per requested token ID: tracked wallets holding it, largest first. Absent when the token is not a Solana token. */
  holders: Record<string, Holding[]>;
};

async function savedWallets(userId: string | null): Promise<SavedWallet[]> {
  if (!userId) return [];
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("tracked_wallets").select("address,label,hidden").eq("user_id", userId).order("created_at", { ascending: true }).limit(CUSTOM_WALLET_LIMIT + DEFAULT_WALLETS.length);
  return data ?? [];
}

/** The exact Solana mint of a CoinGecko listing, or null when the asset is not a Solana token. */
async function solanaIdentity(id: string) {
  if (id.startsWith("hl:") || id.startsWith("lp:")) return null;
  try {
    const cg = coinGeckoId(id);
    const meta = listing.parse(await cgFetch<unknown>(`/coins/${encodeURIComponent(cg)}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false`, 24 * 60 * 60 * 1000));
    const mint = solanaMint(meta, cg);
    return mint ? { id: cg, mint } : null;
  } catch {
    return null;
  }
}

/** Tracked wallets (built-in plus the signed-in user's own) and which of them hold the given Solana tokens. */
export const getTracking = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => tokens.parse(d))
  .handler(async ({ data }): Promise<Tracking> => {
    const { optionalUserId } = await import("./auth.server");
    const userId = await optionalUserId();
    const wallets = effectiveWallets(await savedWallets(userId));
    const [entries, identities] = await Promise.all([
      Promise.all(wallets.map((w) => walletBalances(w.address))),
      Promise.all(data.tokens.map(solanaIdentity)),
    ]);
    const holders: Record<string, Holding[]> = {};
    data.tokens.forEach((id, i) => {
      const identity = identities[i];
      if (!identity) return;
      holders[id] = wallets.flatMap((w, j) => {
        const held = holdingOf(identity, entries[j]?.balances ?? []);
        return held ? [{ address: w.address, label: w.label, ...held }] : [];
      }).sort((a, b) => b.valueUsd - a.valueUsd);
    });
    return {
      signedIn: userId !== null,
      holders,
      wallets: wallets.map((w, j) => {
        const entry = entries[j];
        return {
          ...w,
          totalUsd: entry ? entry.totalUsd : null,
          top: (entry?.balances ?? []).filter((b) => b.valueUsd !== null && b.symbol).slice(0, 3).map((b) => ({ symbol: b.symbol, valueUsd: b.valueUsd ?? 0 })),
        };
      }),
    };
  });

const walletInput = z.object({
  address: z.string().trim().refine(isSolanaAddress, "Enter a valid Solana wallet address."),
  label: z.string().trim().min(1, "Give the wallet a name.").max(40),
});

export const addTrackedWallet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => walletInput.parse(d))
  .handler(async ({ data, context }): Promise<{ error: string | null }> => {
    const { data: rows } = await context.supabase.from("tracked_wallets").select("address,hidden");
    const existing = (rows ?? []).find((r) => r.address === data.address);
    const builtIn = new Set(DEFAULT_WALLETS.map((w) => w.address));
    const custom = (rows ?? []).filter((r) => !builtIn.has(r.address) && r.address !== data.address).length;
    if (!builtIn.has(data.address) && custom >= CUSTOM_WALLET_LIMIT) return { error: `You can track up to ${CUSTOM_WALLET_LIMIT} of your own wallets.` };
    const { error } = existing
      ? await context.supabase.from("tracked_wallets").update({ label: data.label, hidden: false }).eq("address", data.address)
      : await context.supabase.from("tracked_wallets").insert({ address: data.address, label: data.label });
    return { error: error ? "Couldn't save this wallet. Please retry." : null };
  });

export const removeTrackedWallet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ address: z.string().refine(isSolanaAddress) }).parse(d))
  .handler(async ({ data, context }): Promise<{ error: string | null }> => {
    const builtIn = DEFAULT_WALLETS.find((w) => w.address === data.address);
    // A built-in wallet is hidden for this user rather than deleted, so it stays out of their list.
    const { error } = builtIn
      ? await context.supabase.from("tracked_wallets").upsert({ address: data.address, label: builtIn.label, hidden: true, user_id: context.userId }, { onConflict: "user_id,address" })
      : await context.supabase.from("tracked_wallets").delete().eq("address", data.address);
    return { error: error ? "Couldn't remove this wallet. Please retry." : null };
  });

type RawNews = { title?: string; url?: string; posted_at?: string; source_name?: string; related_coin_ids?: string[] };

/** Recent articles tagged with the given CoinGecko listings, newest first. Exchange-only instruments have no coin news. */
export const getTokenNews = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => tokens.parse(d))
  .handler(async ({ data }): Promise<NewsItem[]> => {
    const byUrl = new Map<string, NewsItem>();
    await Promise.all(data.tokens.filter((id) => !id.startsWith("hl:") && !id.startsWith("lp:")).map(async (id) => {
      for (const page of [1, 2]) {
        let rows: RawNews[];
        try {
          const json = await cgFetch<unknown>(`/news?coin_id=${encodeURIComponent(coinGeckoId(id))}&per_page=20&page=${page}`, 15 * 60 * 1000, { deep: true });
          rows = Array.isArray(json) ? (json as RawNews[]) : [];
        } catch {
          return;
        }
        for (const r of rows) {
          if (!r.title || !r.posted_at || !r.url?.startsWith("https://")) continue;
          const seen = byUrl.get(r.url);
          if (seen) { if (!seen.coins.includes(id)) seen.coins.push(id); continue; }
          byUrl.set(r.url, { title: r.title, url: r.url, source: r.source_name ?? "", postedAt: r.posted_at, coins: [id] });
        }
        if (rows.length < 20) return;
      }
    }));
    return [...byUrl.values()].sort((a, b) => b.postedAt.localeCompare(a.postedAt));
  });
