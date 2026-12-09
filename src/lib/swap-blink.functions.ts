import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { cgFetch } from "./market-feed.server";
import { JupiterBusyError, jupiterQuote, jupiterToken, raydiumQuote } from "./swap-action.server";
import { evmPair } from "./swap-evm";
import { actionOrigin, fromBaseUnits, isSolanaAddress, isSwapAmount, solanaMint, swapActionUrl, toBaseUnits } from "./swap-blink";

const assetId = z.string().min(1).max(160).regex(/^[a-zA-Z0-9:_-]+$/);
const mintId = z.string().min(32).max(44).refine(isSolanaAddress);
const swapAmount = z.string().max(40).refine(isSwapAmount);
const noBlink = (error: string) => ({ actionUrl: null, inputMint: null, outputMint: null, network: null, error });
const listing = z.object({ id: z.string(), platforms: z.record(z.string(), z.string().nullable()).optional() });

/** Verifies the exact pair for swapping: two Solana tokens (Blink, Jupiter, Raydium) or two tokens on one EVM chain (Uniswap, 1inch). */
export const getSwapBlink = createServerFn({ method: "GET" })
  .inputValidator(z.object({ tokenA: assetId, tokenB: assetId }))
  .handler(async ({ data }): Promise<{ actionUrl: string | null; inputMint: string | null; outputMint: string | null; network: string | null; error: string | null }> => {
    if (data.tokenA.startsWith("hl:") || data.tokenB.startsWith("hl:")) return noBlink("This market is not an on-chain token. Choose two tokens on the same network to swap.");
    try {
      const getListing = async (id: string) => listing.parse(
        await cgFetch<unknown>(`/coins/${encodeURIComponent(id)}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false`, 24 * 60 * 60 * 1000),
      );
      const [a, b] = await Promise.all([getListing(data.tokenA), getListing(data.tokenB)]);
      const inputMint = solanaMint(a, data.tokenA), outputMint = solanaMint(b, data.tokenB);
      let solanaError: string | null = null;
      if (inputMint && outputMint) {
        const [input, output] = await Promise.all([jupiterToken(inputMint), jupiterToken(outputMint)]);
        if (input && output) return { actionUrl: swapActionUrl(actionOrigin(getRequest().url), inputMint, outputMint), inputMint, outputMint, network: "solana", error: null };
        solanaError = "Jupiter doesn't list one of these tokens, so this pair can't be swapped.";
      }
      const evm = evmPair(a, data.tokenA, b, data.tokenB);
      if (evm) return { actionUrl: null, inputMint: evm.input, outputMint: evm.output, network: evm.chain, error: null };
      return noBlink(solanaError ?? "Both assets need verified token addresses on the same network to swap.");
    } catch (error) {
      console.error("getSwapBlink failed", error);
      return noBlink(error instanceof JupiterBusyError ? "Jupiter is busy right now. Please retry in a few seconds." : "Couldn't prepare this pair's swap. Please retry.");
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
