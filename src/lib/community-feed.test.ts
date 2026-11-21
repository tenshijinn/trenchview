import { expect, test } from "vitest";
import { callQueryFilters } from "./community";

test("global Community feed includes every pair even when community overlays are off", () => {
  expect(callQueryFilters("all", "xtsla", "amd", "me", false)).toEqual([]);
});
test("own chart overlays filter by exact ordered pair and signed-in owner", () => {
  expect(callQueryFilters("pair", "xtsla", "amd", "me", false)).toEqual([["token_a", "xtsla"], ["token_b", "amd"], ["user_id", "me"]]);
});
test("community chart overlays stay on the exact ordered pair without owner filtering", () => {
  expect(callQueryFilters("pair", "xtsla", "amd", "me", true)).toEqual([["token_a", "xtsla"], ["token_b", "amd"]]);
});