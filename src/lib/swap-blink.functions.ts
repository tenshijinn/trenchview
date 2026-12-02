import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { cgFetch } from "./market-feed.server";
import { JupiterBusyError, jupiterToken } from "./swap-action.server";
import { actionOrigin, solanaMint, swapActionUrl } from "./swap-blink";

const assetId = z.string().min(1).max(160).regex(/^[a-zA-Z0-9:_-]+$/);
export const getSwapBlink = createServerFn({ method: "GET" })
  .inputValidator(z.object({ tokenA: assetId, tokenB: assetId }))
  .handler(async ({ data }): Promise<{ actionUrl: string | null; error: string | null }> => {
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
      const [input, output] = await Promise.all([jupiterToken(inputMint), jupiterToken(outputMint)]);
      if (!input || !output) return { actionUrl: null, error: "Jupiter doesn't list one of these tokens, so this pair can't be swapped." };
      return { actionUrl: swapActionUrl(actionOrigin(getRequest().url), inputMint, outputMint), error: null };
    } catch (error) {
      console.error("getSwapBlink failed", error);
      return { actionUrl: null, error: error instanceof JupiterBusyError ? "Jupiter is busy right now. Please retry in a few seconds." : "Couldn't prepare this pair's Blink. Please retry." };
    }
  });
