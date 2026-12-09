import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { hyperliquidMarkets, hyperliquidPerpStats } from "./hyperliquid.server";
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
      const links = hyperTradeLinks(data, await hyperliquidMarkets());
      const stats = await hyperliquidPerpStats();
      return { links: links.map((link) => {
        const perp = link.kind === "perp" ? stats.get(link.coin) : undefined;
        return perp ? { ...link, stats: perp } : link;
      }) };
    } catch (error) {
      console.error("getHyperliquidTrade failed", error);
      return { links: [] };
    }
  });
