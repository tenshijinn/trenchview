import { expect, test } from "vitest";
import { placeChartCall } from "./call-placement";

test("upper-half candles place the post below and link to the candle low", () => {
  const p = placeChartCall(400, 100, 140, 800, 600);
  expect(p.below).toBe(true);
  expect(p.top).toBeGreaterThanOrEqual(300);
  expect(p.anchorY).toBe(140);
  expect(p.connectorY).toBe(p.top);
});
test("lower-half candles place the post above and link to the candle high", () => {
  const p = placeChartCall(400, 450, 490, 800, 600);
  expect(p.below).toBe(false);
  expect(p.top + p.cardHeight).toBeLessThanOrEqual(300);
  expect(p.anchorY).toBe(450);
  expect(p.connectorY).toBe(p.top + p.cardHeight);
});
test("edge candles keep the whole post and connector inside the pane", () => {
  const p = placeChartCall(799, 10, 40, 800, 400);
  expect(p.left + p.cardWidth).toBeLessThanOrEqual(796);
  expect(p.top + p.cardHeight).toBeLessThanOrEqual(396);
  expect(p.connectorX).toBeLessThan(p.left + p.cardWidth);
});