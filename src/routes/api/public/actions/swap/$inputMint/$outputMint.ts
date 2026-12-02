import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { JupiterBusyError, jupiterQuote, jupiterSwapTransaction, jupiterToken } from "@/lib/swap-action.server";
import { SWAP_ACTION_PATH, actionOrigin, fromBaseUnits, isSolanaAddress, isSwapAmount, swapActionMetadata, toBaseUnits } from "@/lib/swap-blink";

// Solana Actions spec: every response, errors included, carries these headers.
const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Action-Version, X-Accept-Blockchain-Ids",
  "Access-Control-Expose-Headers": "X-Action-Version, X-Blockchain-Ids",
  "X-Action-Version": "2.4",
  "X-Blockchain-Ids": "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp",
  "Cache-Control": "no-store",
};
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: HEADERS });
const fail = (message: string, status = 400) => json({ message }, status);
const busy = (error: unknown) => (error instanceof JupiterBusyError ? fail("Jupiter is busy right now. Please try again in a few seconds.", 503) : null);

async function pair(params: { inputMint: string; outputMint: string }) {
  const { inputMint, outputMint } = params;
  if (!isSolanaAddress(inputMint) || !isSolanaAddress(outputMint) || inputMint === outputMint) return null;
  const [input, output] = await Promise.all([jupiterToken(inputMint), jupiterToken(outputMint)]);
  return input && output ? { input, output } : null;
}

export const Route = createFileRoute("/api/public/actions/swap/$inputMint/$outputMint")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: HEADERS }),
      GET: async ({ request, params }) => {
        try {
          const tokens = await pair(params);
          if (!tokens) return fail("This pair can't be swapped on Jupiter.", 404);
          const { input, output } = tokens;
          const amount = new URL(request.url).searchParams.get("amount") ?? undefined;
          const units = amount ? toBaseUnits(amount, input.decimals) : null;
          // The estimate is display only; the binding quote is fetched again when the wallet asks for the transaction.
          const estimate = units ? await jupiterQuote(input.mint, output.mint, units).then((quote) => fromBaseUnits(quote.outAmount, output.decimals)).catch(() => undefined) : undefined;
          return json(swapActionMetadata({
            path: `${SWAP_ACTION_PATH}/${input.mint}/${output.mint}`,
            fallbackIcon: `${actionOrigin(request.url)}/favicon.png`,
            input, output, amount: units ? amount : undefined, estimate,
          }));
        } catch (error) {
          console.error("swap action GET failed", error);
          return busy(error) ?? fail("Couldn't load this swap. Please try again.", 502);
        }
      },
      POST: async ({ request, params }) => {
        try {
          const body = z.object({ account: z.string().refine(isSolanaAddress) }).safeParse(await request.json().catch(() => null));
          if (!body.success) return fail("Connect a Solana wallet to swap.");
          const amount = new URL(request.url).searchParams.get("amount") ?? "";
          if (!isSwapAmount(amount)) return fail("Enter a positive amount to pay.");
          const tokens = await pair(params);
          if (!tokens) return fail("This pair can't be swapped on Jupiter.", 404);
          const { input, output } = tokens;
          const units = toBaseUnits(amount, input.decimals);
          if (!units) return fail(`That amount is too small for ${input.symbol}.`);
          let quote;
          try {
            quote = await jupiterQuote(input.mint, output.mint, units);
          } catch (error) {
            console.error("swap action quote failed", error);
            return busy(error) ?? fail(`Jupiter has no route for ${amount} ${input.symbol} to ${output.symbol} right now.`);
          }
          const transaction = await jupiterSwapTransaction(quote, body.data.account);
          return json({ type: "transaction", transaction, message: `Swapping ${amount} ${input.symbol} for about ${fromBaseUnits(quote.outAmount, output.decimals)} ${output.symbol}` });
        } catch (error) {
          console.error("swap action POST failed", error);
          return busy(error) ?? fail("Couldn't build this swap. Check your balance and try again.", 502);
        }
      },
    },
  },
});
