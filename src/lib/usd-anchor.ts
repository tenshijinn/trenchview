import type { Candle } from "./indicators";

export type UsdAnchorPoint = {
  time: number;
  value: number;
  aReturn: number;
  bReturn: number;
  basketReturn: number;
  ratioReturn: number;
  expansion: boolean;
  state: "Both gaining USD" | "Both losing USD" | "Mixed USD performance" | "USD unchanged";
};

/** A fixed-unit 50/50 USD basket, rebased to the first shared ratio close. */
export function usdAnchor(candles: Candle[]): UsdAnchorPoint[] {
  const base = candles[0];
  if (!base || !valid(base)) return [];
  const a0 = base.usdA;
  const b0 = base.usdB;
  if (a0 == null || b0 == null) return [];
  return candles.flatMap((c) => {
    if (!valid(c) || c.usdA == null || c.usdB == null) return [];
    const a = c.usdA / a0;
    const b = c.usdB / b0;
    const basket = (a + b) / 2;
    const ratio = c.close / base.close;
    return [{
      time: c.time,
      value: base.close * basket,
      aReturn: (a - 1) * 100,
      bReturn: (b - 1) * 100,
      basketReturn: (basket - 1) * 100,
      ratioReturn: (ratio - 1) * 100,
      expansion: ratio > 1 && a >= 1 && b >= 1,
      state: a === 1 && b === 1 ? "USD unchanged" as const
        : a >= 1 && b >= 1 ? "Both gaining USD" as const
        : a <= 1 && b <= 1 ? "Both losing USD" as const
        : "Mixed USD performance" as const,
    }];
  });
}

function valid(c: Candle): boolean {
  return Number.isFinite(c.usdA) && Number.isFinite(c.usdB)
    && (c.usdA ?? 0) > 0 && (c.usdB ?? 0) > 0
    && Number.isFinite(c.close) && c.close > 0;
}