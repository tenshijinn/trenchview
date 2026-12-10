import { describe, expect, it } from "vitest";
import { DEFAULT_WALLETS, effectiveWallets, heldByText, holdingOf, newsByCandle, type WalletBalance } from "./tracking";

const bal = (p: Partial<WalletBalance>): WalletBalance => ({ mint: null, coinId: null, symbol: "X", balance: 1, valueUsd: 10, ...p });

describe("tracked wallets", () => {
  it("ships ten distinct built-in wallets", () => {
    expect(DEFAULT_WALLETS).toHaveLength(10);
    expect(new Set(DEFAULT_WALLETS.map((w) => w.address)).size).toBe(10);
  });

  it("words the label as '[token] held by x +N more'", () => {
    expect(heldByText("kPEPE", [{ label: "Ansem" }, { label: "a" }, { label: "b" }, { label: "c" }, { label: "d" }])).toBe("kPEPE held by Ansem +4 more");
    expect(heldByText("BONK", [{ label: "Ansem" }])).toBe("BONK held by Ansem");
    expect(heldByText("BONK", [])).toBeNull();
  });

  it("matches holdings by exact CoinGecko ID or mint, never by ticker", () => {
    const token = { id: "bonk", mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" };
    expect(holdingOf(token, [bal({ symbol: "BONK", mint: "FakeMint1111111111111111111111111111111111", valueUsd: 500 })])).toBeNull();
    expect(holdingOf(token, [bal({ mint: token.mint, balance: 5, valueUsd: 20 })])).toEqual({ balance: 5, valueUsd: 20 });
    expect(holdingOf(token, [bal({ coinId: "bonk", balance: 2, valueUsd: 3 })])).toEqual({ balance: 2, valueUsd: 3 });
  });

  it("adds native and wrapped SOL together and ignores dust", () => {
    const sol = { id: "solana", mint: "So11111111111111111111111111111111111111112" };
    expect(holdingOf(sol, [bal({ coinId: "solana", balance: 2, valueUsd: 120 }), bal({ coinId: "wrapped-solana", mint: sol.mint, balance: 1, valueUsd: 60 })])).toEqual({ balance: 3, valueUsd: 180 });
    expect(holdingOf(sol, [bal({ coinId: "solana", balance: 0.001, valueUsd: 0.06 })])).toBeNull();
  });

  it("hides built-ins the user removed and appends their own wallets", () => {
    const first = DEFAULT_WALLETS[0]!;
    const list = effectiveWallets([{ address: first.address, label: first.label, hidden: true }, { address: "5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1", label: "Mine", hidden: false }]);
    expect(list).toHaveLength(10);
    expect(list.some((w) => w.address === first.address)).toBe(false);
    expect(list.at(-1)).toEqual({ address: "5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1", label: "Mine", custom: true });
  });
});

describe("news markers", () => {
  const day = 86400;
  const item = (postedAt: string) => ({ title: "t", url: "https://example.com", source: "s", postedAt, coins: ["bonk"] });
  it("puts each article on the candle open at its publication time", () => {
    const t0 = Date.parse("2026-12-08T00:00:00Z") / 1000;
    const groups = newsByCandle([t0, t0 + day, t0 + 2 * day], day, [item("2026-12-09T14:30:00Z"), item("2026-12-09T02:00:00Z"), item("2026-12-10T16:00:00Z"), item("2026-12-01T00:00:00Z")]);
    expect(groups.map((g) => [g.time, g.items.length])).toEqual([[t0 + day, 2], [t0 + 2 * day, 1]]);
    expect(groups[0]!.items[0]!.postedAt).toBe("2026-12-09T14:30:00Z");
  });
});
