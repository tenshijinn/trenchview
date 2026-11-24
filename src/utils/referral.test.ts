import { describe, it, expect } from "vitest";
import { matchReferralCode } from "./payments.functions";

describe("referral codes", () => {
  it("accepts CryptoCoinCollectors2026", () => {
    expect(matchReferralCode("cryptocoincollectors2026")).toBe("CryptoCoinCollectors2026");
  });
  it("accepts BlackFriday2026", () => {
    expect(matchReferralCode(" blackfriday2026 ")).toBe("BlackFriday2026");
  });
  it("rejects BlackFriday2027", () => {
    expect(matchReferralCode("BlackFriday2027")).toBeNull();
  });
});
