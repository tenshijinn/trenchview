export type PreparedSwap = {
  pair: string;
  actionUrl: string | null;
  inputMint: string | null;
  outputMint: string | null;
  /** "solana", or the EVM chain both tokens share; absent on results from before EVM routes existed. */
  network?: string | null;
  error: string | null;
};

/** Only the exact currently verified pair may expose the chart's swap controls. */
export function canShowSwap(tokenA: string | undefined, tokenB: string | undefined, prepared: PreparedSwap | null): boolean {
  if (!tokenA || !tokenB || tokenA === tokenB || tokenA.startsWith("hl:") || tokenB.startsWith("hl:")) return false;
  return prepared?.pair === JSON.stringify([tokenA, tokenB]) && Boolean(prepared.inputMint && prepared.outputMint) && !prepared.error;
}
