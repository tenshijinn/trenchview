/** EVM chains the DEX routes can open, in the order a shared chain is preferred. Keys are CoinGecko platform ids. */
export const EVM_CHAINS = [
  { key: "ethereum", label: "Ethereum", chainId: 1, uniswap: "mainnet", native: "ethereum" },
  { key: "base", label: "Base", chainId: 8453, uniswap: "base", native: "ethereum" },
  { key: "arbitrum-one", label: "Arbitrum", chainId: 42161, uniswap: "arbitrum", native: "ethereum" },
  { key: "optimistic-ethereum", label: "Optimism", chainId: 10, uniswap: "optimism", native: "ethereum" },
  { key: "polygon-pos", label: "Polygon", chainId: 137, uniswap: "polygon", native: "polygon-ecosystem-token" },
  { key: "binance-smart-chain", label: "BNB Chain", chainId: 56, uniswap: "bnb", native: "binancecoin" },
  { key: "avalanche", label: "Avalanche", chainId: 43114, uniswap: "avalanche", native: "avalanche-2" },
] as const;

export type EvmChain = (typeof EVM_CHAINS)[number];
export type EvmChainKey = EvmChain["key"];

/** A chain's own coin has no contract address; routes translate this marker themselves. */
export const NATIVE = "native";

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
export const isEvmToken = (value: string) => value === NATIVE || ADDRESS.test(value);
export const evmChain = (key: string | null | undefined): EvmChain | null => EVM_CHAINS.find((chain) => chain.key === key) ?? null;

type Listing = { id: string; platforms?: Record<string, string | null> | undefined };

function addressOn(chain: EvmChain, listing: Listing, id: string): string | null {
  if (listing.id !== id) return null;
  if (id === chain.native) return NATIVE;
  const address = listing.platforms?.[chain.key];
  return address && ADDRESS.test(address) ? address : null;
}

/** The first chain where both exact listings have a contract (or are its own coin); tickers are never used. */
export function evmPair(a: Listing, idA: string, b: Listing, idB: string): { chain: EvmChainKey; input: string; output: string } | null {
  for (const chain of EVM_CHAINS) {
    const input = addressOn(chain, a, idA);
    const output = addressOn(chain, b, idB);
    if (input && output && input.toLowerCase() !== output.toLowerCase()) return { chain: chain.key, input, output };
  }
  return null;
}
