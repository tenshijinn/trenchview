import { describe, expect, it } from "vitest";
import { delistedAssetIds, unavailableAssetIds } from "./asset-status";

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
  it("marks a missing legacy USBOND ID unavailable without aliasing its market", () => {
    expect(unavailableAssetIds(["bitcoin", "usbond-derivatives", "hl:perp:km:USBOND"], ["bitcoin"])).toEqual(["usbond-derivatives"]);
  });
  it("does not mark assets unavailable when the catalog read failed", () => {
    expect(unavailableAssetIds(["bitcoin", "usbond-derivatives"], null)).toEqual([]);
  });
});