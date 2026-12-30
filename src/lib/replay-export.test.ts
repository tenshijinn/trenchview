import { describe, expect, it } from "vitest";
import { paintFrame, type FrameLayers } from "./replay-export";

type Op = { kind: string; alpha: number; args: number[] };

/** Records the draw order and opacity a clip frame is painted with. */
class StubCtx {
  ops: Op[] = [];
  fillStyle = "";
  strokeStyle = "";
  lineWidth = 1;
  font = "";
  textAlign = "left";
  textBaseline = "alphabetic";
  imageSmoothingQuality = "high";
  filter = "none";
  private alpha = 1;
  get globalAlpha() { return this.alpha; }
  set globalAlpha(value: number) { this.alpha = value; }
  setTransform() {}
  fillRect() { this.ops.push({ kind: "fillRect", alpha: this.alpha, args: [] }); }
  drawImage(_image: CanvasImageSource, ...args: number[]) { this.ops.push({ kind: "drawImage", alpha: this.alpha, args }); }
  beginPath() {}
  roundRect() {}
  stroke() {}
  fillText() {}
  measureText(text: string) { return { width: text.length * 6 }; }
}

const frame = (watermark: FrameLayers["watermark"]): FrameLayers => ({
  width: 1000,
  height: 600,
  headerHeight: 44,
  background: "#101014",
  text: "#f5f5f5",
  title: "$A / $B",
  detail: "1D · 1 Jan",
  brand: "trenchview.app",
  watermark,
  layers: [{ image: {} as CanvasImageSource, x: 0, y: 0, width: 1000, height: 556 }],
  pnl: null,
});

const mark = { image: {} as CanvasImageSource, width: 1240, height: 189 };

describe("replay clip watermark", () => {
  it("paints the TrenchView mark behind the candles", () => {
    const ctx = new StubCtx();
    paintFrame(ctx as unknown as CanvasRenderingContext2D, 1000, 600, frame(mark));
    const drawn = ctx.ops.filter((o) => o.kind === "drawImage");
    expect(drawn).toHaveLength(2);
    expect(drawn[0]!.alpha).toBeCloseTo(0.33);
    expect(drawn[1]!.alpha).toBe(1);
  });

  it("centres the mark in the candle area, not over the header", () => {
    const ctx = new StubCtx();
    paintFrame(ctx as unknown as CanvasRenderingContext2D, 1000, 600, frame(mark));
    const args = ctx.ops.filter((o) => o.kind === "drawImage")[0]!.args;
    expect(args[0]).toBe(190);
    expect(args[2]).toBe(620);
    expect(args[1]!).toBeGreaterThan(44);
    expect(args[1]! + args[3]!).toBeLessThan(600);
  });

  it("still saves the clip when the mark cannot load", () => {
    const ctx = new StubCtx();
    paintFrame(ctx as unknown as CanvasRenderingContext2D, 1000, 600, frame(null));
    expect(ctx.ops.filter((o) => o.kind === "drawImage")).toHaveLength(1);
  });
});
