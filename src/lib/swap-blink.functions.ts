import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { cgFetch } from "./market-feed.server";
import { solanaMint, swapActionUrl } from "./swap-blink";

const assetId = z.string().min(1).max(160).regex(/^[a-zA-Z0-9:_-]+$/);
export const getSwapBlink = createServerFn({ method: "GET" })
  .inputValidator(z.object({ tokenA: assetId, tokenB: assetId }))
  .handler(async ({ data }): Promise<{ actionUrl: string | null; error: string | null }> => {
    const template = process.env["SOLANA_SWAP_ACTION_URL"];
    if (!template) return { actionUrl: null, error: "Swap Blink provider not connected yet." };
    if (data.tokenA.startsWith("hl:") || data.tokenB.startsWith("hl:")) return { actionUrl: null, error: "This market is not a Solana token. Choose two Solana assets to swap." };
    try {
      const getMint = async (id: string) => {
        if (id === "solana") return solanaMint({ id }, id);
        const metadata = z.object({ id: z.string(), platforms: z.record(z.string(), z.string().nullable()).optional() }).parse(
          await cgFetch<unknown>(`/coins/${encodeURIComponent(id)}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false`, 24 * 60 * 60 * 1000),
        );
        return solanaMint(metadata, id);
      };
      const [inputMint, outputMint] = await Promise.all([getMint(data.tokenA), getMint(data.tokenB)]);
      if (!inputMint || !outputMint) return { actionUrl: null, error: "Both assets need verified Solana token addresses to swap." };
      return { actionUrl: swapActionUrl(template, inputMint, outputMint), error: null };
    } catch {
      return { actionUrl: null, error: "Couldn't prepare this pair's Blink. Please retry or check the swap provider." };
    }
  });