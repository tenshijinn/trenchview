import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { cgFetch } from "./market-feed.server";
import { JupiterBusyError, jupiterQuote, jupiterToken, raydiumQuote } from "./swap-action.server";
import { actionOrigin, fromBaseUnits, isSolanaAddress, isSwapAmount, solanaMint, swapActionUrl, toBaseUnits } from "./swap-blink";

const assetId = z.string().min(1).max(160).regex(/^[a-zA-Z0-9:_-]+$/);
const mintId = z.string().min(32).max(44).refine(isSolanaAddress);
const swapAmount = z.string().max(40).refine(isSwapAmount);
const noBlink = (error: string) => ({ actionUrl: null, inputMint: null, outputMint: null, error });

export const getSwapBlink = createServerFn({ method: "GET" })
  .inputValidator(z.object({ tokenA: assetId, tokenB: assetId }))
  .handler(async ({ data }): Promise<{ actionUrl: string | null; inputMint: string | null; outputMint: string | null; error: string | null }> => {
    if (data.tokenA.startsWith("hl:") || data.tokenB.startsWith("hl:")) return noBlink("This market is not a Solana token. Choose two Solana assets to swap.");
    try {
      const getMint = async (id: string) => {
        if (id === "solana") return solanaMint({ id }, id);
        const metadata = z.object({ id: z.string(), platforms: z.record(z.string(), z.string().nullable()).optional() }).parse(
          await cgFetch<unknown>(`/coins/${encodeURIComponent(id)}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false`, 24 * 60 * 60 * 1000),
        );
        return solanaMint(metadata, id);
      };
      const [inputMint, outputMint] = await Promise.all([getMint(data.tokenA), getMint(data.tokenB)]);
      if (!inputMint || !outputMint) return noBlink("Both assets need verified Solana token addresses to swap.");
      const [input, output] = await Promise.all([jupiterToken(inputMint), jupiterToken(outputMint)]);
      if (!input || !output) return noBlink("Jupiter doesn't list one of these tokens, so this pair can't be swapped.");
      return { actionUrl: swapActionUrl(actionOrigin(getRequest().url), inputMint, outputMint), inputMint, outputMint, error: null };
    } catch (error) {
      console.error("getSwapBlink failed", error);
      return noBlink(error instanceof JupiterBusyError ? "Jupiter is busy right now. Please retry in a few seconds." : "Couldn't prepare this pair's Blink. Please retry.");
    }
  });

/** Live estimates per route for the exact verified mint pair; chart prices are never used. */
export const getSwapQuote = createServerFn({ method: "GET" })
  .inputValidator(z.object({ inputMint: mintId, outputMint: mintId, amount: swapAmount }))
  .handler(async ({ data }): Promise<{ outputAmount: string | null; raydiumAmount: string | null; error: string | null }> => {
    const none = (error: string) => ({ outputAmount: null, raydiumAmount: null, error });
    if (data.inputMint === data.outputMint) return none("Choose two different Solana assets.");
    try {
      const [input, output] = await Promise.all([jupiterToken(data.inputMint), jupiterToken(data.outputMint)]);
      if (!input || !output) return none("Jupiter doesn't list one of these tokens.");
      const units = toBaseUnits(data.amount, input.decimals);
      if (!units) return none(`Enter at least one ${input.symbol} base unit (the token has ${input.decimals} decimals).`);
      const [jupiter, raydium] = await Promise.allSettled([jupiterQuote(data.inputMint, data.outputMint, units), raydiumQuote(data.inputMint, data.outputMint, units)]);
      if (jupiter.status === "rejected") console.error("getSwapQuote: Jupiter quote failed", jupiter.reason);
      const outputAmount = jupiter.status === "fulfilled" ? fromBaseUnits(jupiter.value.outAmount, output.decimals) : null;
      const raydiumAmount = raydium.status === "fulfilled" && raydium.value ? fromBaseUnits(raydium.value, output.decimals) : null;
      if (outputAmount || raydiumAmount) return { outputAmount, raydiumAmount, error: null };
      return none(jupiter.status === "rejected" && jupiter.reason instanceof JupiterBusyError
        ? "Jupiter is busy, so the live estimate is unavailable. You can still swap; the route quotes again when it opens."
        : "Live estimate unavailable. You can still swap; the route quotes again when it opens.");
    } catch (error) {
      console.error("getSwapQuote failed", error);
      return none("Live estimate unavailable. You can still swap; the route quotes again when it opens.");
    }
  });
