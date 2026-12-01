import { describe, expect, it } from "vitest";
import { delistedAssetIds } from "./asset-status";

describe("delisted assets", () => {
  it("marks only the exact delisted instrument, not another USBOND market", () => {
    expect(delistedAssetIds(["bitcoin", "hl:perp:km:USBOND", "hl:perp:mkts:USBOND", "usbond-derivatives"], [
      { id: "hl:perp:km:USBOND", delisted: true },
      { id: "hl:perp:mkts:USBOND", delisted: false },
    ])).toEqual(["hl:perp:km:USBOND"]);
  });
  it("does not label missing or unavailable feeds as delisted", () => {
    expect(delistedAssetIds(["bitcoin", "hl:perp:km:USBOND"], [])).toEqual([]);
  });
  it("does not infer negative status for saved assets absent from the token cache", () => {
    expect(delistedAssetIds(["hims", "ant", "btcusd", "l1x", "usbond-derivatives"], [{ id: "bitcoin" }])).toEqual([]);
  });
  it("leaves active provider instruments unlabelled", () => {
    expect(delistedAssetIds(["hl:perp:xyz:ANT", "hl:perp:BTC"], [
      { id: "hl:perp:xyz:ANT", delisted: false }, { id: "hl:perp:BTC" },
    ])).toEqual([]);
  });
});