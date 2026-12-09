/** Indicative USD-price conversion only, never a DEX quote or route-ranking input. */
export function swapMarketEstimate(amount: string, priceA: number | null | undefined, priceB: number | null | undefined): number | null {
  if (!/^\d+(\.\d+)?$/.test(amount) || priceA == null || priceB == null) return null;
  const input = Number(amount);
  if (![input, priceA, priceB].every((value) => Number.isFinite(value) && value > 0)) return null;
  const output = input * (priceA / priceB);
  return Number.isFinite(output) && output > 0 ? output : null;
}