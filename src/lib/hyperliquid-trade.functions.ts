import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { hyperliquidMarkets } from "./hyperliquid.server";
import { hyperTradeLinks, type TradeLink } from "./hyperliquid-trade";

/** Hyperliquid spot and perp pages for one exact chart asset; empty when it has no verified market there. */
export const getHyperliquidTrade = createServerFn({ method: "GET" })
  .inputValidator(z.object({
    id: z.string().min(1).max(160).regex(/^[a-zA-Z0-9:_@\/.-]+$/),
    symbol: z.string().min(1).max(40),
    price: z.number().positive().finite().nullable(),
  }))
  .handler(async ({ data }): Promise<{ links: TradeLink[] }> => {
    try {
      return { links: hyperTradeLinks(data, await hyperliquidMarkets()) };
    } catch (error) {
      console.error("getHyperliquidTrade failed", error);
      return { links: [] };
    }
  });
