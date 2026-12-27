// Where an exact listing lives on-chain, and the trade leg an alert asks for.
// Pure and client-safe; addresses come only from the listing matched by exact
// ID, never from a ticker, because tickers are shared by unrelated assets.
import { EVM_CHAINS } from "./swap-evm";

export type ChainFamily = "solana" | "evm" | "other";
export type TokenChain = {
  /** CoinGecko platform id, e.g. `solana`, `base`, `near-protocol`. */
  chain: string;
  family: ChainFamily;
  /** EVM chain id; null elsewhere. */
  chain_id: number | null;
  /** Contract or mint address; null for a chain's own coin. */
  contract: string | null;
  native: boolean;
  decimals: number | null;
};
export type TokenAsset = { id: string; symbol: string; chains: TokenChain[] };

export type ListingFacts = {
  id: string;
  platforms?: Record<string, string | null> | undefined;
  detail_platforms?: Record<string, { decimal_place?: number | null | undefined; contract_address?: string | null | undefined } | null> | undefined;
};

const SOL_MINT = "So11111111111111111111111111111111111111112";
const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/;

/** Coins that are their chain's own asset, keyed by exact listing ID. */
const NATIVE_COINS: Record<string, { chain: string; decimals: number }> = {
  bitcoin: { chain: "bitcoin", decimals: 8 },
  near: { chain: "near-protocol", decimals: 24 },
  dogecoin: { chain: "dogecoin", decimals: 8 },
  litecoin: { chain: "litecoin", decimals: 8 },
  "bitcoin-cash": { chain: "bitcoin-cash", decimals: 8 },
  ripple: { chain: "xrp", decimals: 6 },
  tron: { chain: "tron", decimals: 6 },
  sui: { chain: "sui", decimals: 9 },
  "the-open-network": { chain: "the-open-network", decimals: 9 },
  cardano: { chain: "cardano", decimals: 6 },
  zcash: { chain: "zcash", decimals: 8 },
  stellar: { chain: "stellar", decimals: 7 },
  aptos: { chain: "aptos", decimals: 8 },
};

const decimalsOf = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 36 ? v : null);

/** Every chain the exact listing reports, Solana first, then the swap card's EVM order, then the rest. */
export function tokenChains(listing: ListingFacts | null, id: string): TokenChain[] {
  // Exchange instruments (`hl:`) are not on-chain tokens.
  if (!listing || listing.id !== id || id.startsWith("hl:")) return [];
  const out: TokenChain[] = [];
  const seen = new Set<string>();
  const add = (c: TokenChain) => {
    if (seen.has(c.chain)) return;
    seen.add(c.chain);
    out.push(c);
  };
  const dec = (chain: string) => decimalsOf(listing.detail_platforms?.[chain]?.decimal_place);

  if (id === "solana") add({ chain: "solana", family: "solana", chain_id: null, contract: SOL_MINT, native: true, decimals: 9 });
  const mint = listing.platforms?.["solana"];
  if (mint && SOLANA_ADDRESS.test(mint)) add({ chain: "solana", family: "solana", chain_id: null, contract: mint, native: false, decimals: dec("solana") });

  for (const evm of EVM_CHAINS) {
    if (id === evm.native) {
      add({ chain: evm.key, family: "evm", chain_id: evm.chainId, contract: null, native: true, decimals: 18 });
      continue;
    }
    const address = listing.platforms?.[evm.key];
    if (address && EVM_ADDRESS.test(address)) add({ chain: evm.key, family: "evm", chain_id: evm.chainId, contract: address, native: false, decimals: dec(evm.key) });
  }

  const own = NATIVE_COINS[id];
  if (own) add({ chain: own.chain, family: "other", chain_id: null, contract: null, native: true, decimals: own.decimals });

  for (const [chain, address] of Object.entries(listing.platforms ?? {})) {
    if (!chain || !address || address.length > 200) continue;
    add({ chain, family: EVM_ADDRESS.test(address) ? "evm" : "other", chain_id: null, contract: address, native: false, decimals: dec(chain) });
  }
  return out;
}

export type TradeAction = "BUY" | "SELL" | "ROTATE";

/**
 * A long signal on A/B means holding token A, paid for with token B, exactly as
 * the chart's backtest trades it; leaving the trade swaps A back to B.
 */
export function tradeAction(signal: string): TradeAction | null {
  if (signal === "rotate") return "ROTATE";
  if (signal === "buy" || signal === "test") return "BUY";
  if (signal === "exit" || signal === "stop_hit") return "SELL";
  return null;
}

const leg = (role: "token_a" | "token_b", asset: TokenAsset) => ({ role, id: asset.id, symbol: asset.symbol, chains: asset.chains });

/** The swap an agent should make for this signal; null when the alert is not a trade signal. */
export function tradeLeg(signal: string, a: TokenAsset, b: TokenAsset, resolved: boolean) {
  const action = tradeAction(signal);
  if (!action) return null;
  const sell = action !== "SELL" ? leg("token_b", b) : leg("token_a", a);
  const buy = action !== "SELL" ? leg("token_a", a) : leg("token_b", b);
  let shared: { chain: string; family: ChainFamily; chain_id: number | null; sell_contract: string | null; buy_contract: string | null; sell_decimals: number | null; buy_decimals: number | null } | null = null;
  for (const s of sell.chains) {
    const m = buy.chains.find((c) => c.chain === s.chain);
    if (!m) continue;
    shared = { chain: s.chain, family: s.family, chain_id: s.chain_id, sell_contract: s.contract, buy_contract: m.contract, sell_decimals: s.decimals, buy_decimals: m.decimals };
    break;
  }
  const bothOnChain = sell.chains.length > 0 && buy.chains.length > 0;
  return {
    action,
    reason: signal,
    sell,
    buy,
    /** True when both tokens have a known chain; otherwise the agent must not trade on this document alone. */
    executable: bothOnChain,
    /** False when addresses could not be looked up right now. */
    addresses_resolved: resolved,
    route: shared ? ("SWAP" as const) : bothOnChain ? ("BRIDGE_AND_SWAP" as const) : null,
    cross_chain: bothOnChain ? !shared : null,
    shared_chain: shared,
  };
}

export type TradeLeg = ReturnType<typeof tradeLeg>;
