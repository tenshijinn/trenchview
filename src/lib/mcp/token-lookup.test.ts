import { describe, expect, it } from "vitest";
import { pickListing } from "./token-lookup";

const coins = [
  { id: "paypal-usd", symbol: "PYUSD", name: "PayPal USD", market_cap_rank: 90 },
  { id: "paypal-tokenized-stock-other", symbol: "PYPL", name: "PayPal Other", market_cap_rank: null },
  { id: "paypal-holdings-inc-robinhood-token", symbol: "PYPL", name: "PayPal Holdings, Inc. • Robinhood Token", market_cap_rank: 6084 },
];

describe("pickListing", () => {
  it("matches a ticker exactly and prefers the largest listing", () => {
    const { match, others } = pickListing("pypl", coins);
    expect(match?.id).toBe("paypal-holdings-inc-robinhood-token");
    expect(others.map((o) => o.id)).toEqual(["paypal-tokenized-stock-other"]);
  });

  it("uses an exact id over any ticker", () => {
    expect(pickListing("paypal-tokenized-stock-other", coins).match?.id).toBe("paypal-tokenized-stock-other");
  });

  it("never accepts a partial match, only suggests it", () => {
    const { match, others } = pickListing("paypal", coins);
    expect(match).toBeNull();
    expect(others).toHaveLength(3);
  });
});
