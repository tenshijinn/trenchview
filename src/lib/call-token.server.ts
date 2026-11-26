import { z } from "zod";
import { hyperliquidMarkets } from "./hyperliquid.server";

/** Fetch by exact provider ID; never guess an asset from its ticker. */
export async function fetchCallToken(id: string) {
  if (id.startsWith("hl:")) {
    const token = (await hyperliquidMarkets()).find(asset => asset.id === id);
    if (!token) throw new Error("This exact Hyperliquid instrument is unavailable.");
    return { id: token.id, symbol: token.symbol, name: token.name, image: "", rank: null, updated_at: new Date().toISOString() };
  }
  const pro = process.env["COINGECKO_PRO_API_KEY"];
  const key = pro || process.env["COINGECKO_API_KEY"];
  const headers: Record<string, string> = { accept: "application/json", "user-agent": "TrenchView/1.0" };
  if (key) headers[pro ? "x-cg-pro-api-key" : "x-cg-demo-api-key"] = key;
  const response = await fetch(`https://${pro ? "pro-api" : "api"}.coingecko.com/api/v3/coins/${encodeURIComponent(id)}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false`, { headers, signal: AbortSignal.timeout(15000) });
  if (!response.ok) {
    const detail = await response.text();
    console.error(`Call asset lookup failed [${response.status}]: ${detail}`);
    throw new Error(`Couldn't verify this exact chart asset (${response.status}). Please retry when market data is available.`);
  }
  const token = z.object({ id: z.literal(id), symbol: z.string().min(1), name: z.string().min(1), image: z.object({ large: z.string().optional(), small: z.string().optional() }).optional() }).parse(await response.json());
  return { id: token.id, symbol: token.symbol.toUpperCase(), name: token.name, image: token.image?.large || token.image?.small || "", rank: null, updated_at: new Date().toISOString() };
}