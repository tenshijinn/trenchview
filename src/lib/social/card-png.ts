import type { Candle } from "../indicators";
import { ema } from "../indicators";
import type { PairFacts } from "./post";

// A dependency-free chart card: pixels are drawn into a buffer and encoded as
// PNG with Web-standard APIs, because the server cannot run a browser or
// native image libraries.
export const CARD_W = 1200;
export const CARD_H = 675;

type RGB = [number, number, number];
const BG: RGB = [11, 13, 18];
const PANEL: RGB = [18, 21, 29];
const GRID: RGB = [32, 37, 49];
const TEXT: RGB = [235, 238, 245];
const MUTED: RGB = [130, 138, 156];
const UP: RGB = [34, 197, 94];
const DOWN: RGB = [239, 68, 68];
const BRAND: RGB = [168, 85, 247];

// 5x7 bitmap glyphs, one string of 5 bits per row.
const FONT: Record<string, string> = {
  A: "01110 10001 10001 11111 10001 10001 10001", B: "11110 10001 10001 11110 10001 10001 11110",
  C: "01110 10001 10000 10000 10000 10001 01110", D: "11110 10001 10001 10001 10001 10001 11110",
  E: "11111 10000 10000 11110 10000 10000 11111", F: "11111 10000 10000 11110 10000 10000 10000",
  G: "01110 10001 10000 10111 10001 10001 01111", H: "10001 10001 10001 11111 10001 10001 10001",
  I: "01110 00100 00100 00100 00100 00100 01110", J: "00111 00010 00010 00010 00010 10010 01100",
  K: "10001 10010 10100 11000 10100 10010 10001", L: "10000 10000 10000 10000 10000 10000 11111",
  M: "10001 11011 10101 10101 10001 10001 10001", N: "10001 11001 10101 10011 10001 10001 10001",
  O: "01110 10001 10001 10001 10001 10001 01110", P: "11110 10001 10001 11110 10000 10000 10000",
  Q: "01110 10001 10001 10001 10101 10010 01101", R: "11110 10001 10001 11110 10100 10010 10001",
  S: "01111 10000 10000 01110 00001 00001 11110", T: "11111 00100 00100 00100 00100 00100 00100",
  U: "10001 10001 10001 10001 10001 10001 01110", V: "10001 10001 10001 10001 10001 01010 00100",
  W: "10001 10001 10001 10101 10101 11011 10001", X: "10001 10001 01010 00100 01010 10001 10001",
  Y: "10001 10001 01010 00100 00100 00100 00100", Z: "11111 00001 00010 00100 01000 10000 11111",
  "0": "01110 10001 10011 10101 11001 10001 01110", "1": "00100 01100 00100 00100 00100 00100 01110",
  "2": "01110 10001 00001 00010 00100 01000 11111", "3": "11110 00001 00001 01110 00001 00001 11110",
  "4": "00010 00110 01010 10010 11111 00010 00010", "5": "11111 10000 11110 00001 00001 10001 01110",
  "6": "00110 01000 10000 11110 10001 10001 01110", "7": "11111 00001 00010 00100 01000 01000 01000",
  "8": "01110 10001 10001 01110 10001 10001 01110", "9": "01110 10001 10001 01111 00001 00010 01100",
  $: "00100 01111 10100 01110 00101 11110 00100", "/": "00001 00001 00010 00100 01000 10000 10000",
  ".": "00000 00000 00000 00000 00000 01100 01100", "%": "11001 11010 00010 00100 01000 01011 10011",
  "+": "00000 00100 00100 11111 00100 00100 00000", "-": "00000 00000 00000 11111 00000 00000 00000",
  ":": "00000 01100 01100 00000 01100 01100 00000", "&": "01100 10010 10100 01000 10101 10010 01101",
};

class Canvas {
  readonly px = new Uint8Array(CARD_W * CARD_H * 3);
  rect(x: number, y: number, w: number, h: number, c: RGB) {
    const x0 = Math.max(0, Math.round(x));
    const y0 = Math.max(0, Math.round(y));
    const x1 = Math.min(CARD_W, Math.round(x + w));
    const y1 = Math.min(CARD_H, Math.round(y + h));
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) {
        const i = (yy * CARD_W + xx) * 3;
        this.px[i] = c[0];
        this.px[i + 1] = c[1];
        this.px[i + 2] = c[2];
      }
    }
  }
  line(x0: number, y0: number, x1: number, y1: number, c: RGB, width = 3) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      this.rect(x0 + (x1 - x0) * t - width / 2, y0 + (y1 - y0) * t - width / 2, width, width, c);
    }
  }
  /** Draws uppercase bitmap text; returns the x position after the last glyph. */
  text(value: string, x: number, y: number, scale: number, c: RGB): number {
    let cx = x;
    for (const ch of value.toUpperCase()) {
      const rows = FONT[ch]?.split(" ");
      if (rows) {
        rows.forEach((row, r) => {
          for (let col = 0; col < 5; col++) {
            if (row[col] === "1") this.rect(cx + col * scale, y + r * scale, scale, scale, c);
          }
        });
      }
      cx += 6 * scale;
    }
    return cx;
  }
}

export const textWidth = (value: string, scale: number) => value.length * 6 * scale - scale;

let crcTable: Uint32Array | null = null;
function crc32(bytes: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

/** Encodes 8-bit RGB pixels as a PNG. The image data inside a PNG is always deflated; this is not response compression. */
export async function encodePng(px: Uint8Array, width: number, height: number): Promise<Uint8Array> {
  const stride = width * 3;
  const raw = new Uint8Array((stride + 1) * height);
  for (let y = 0; y < height; y++) raw.set(px.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  const deflated = new Uint8Array(
    await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer(),
  );
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header[8] = 8; // bit depth
  header[9] = 2; // truecolour
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflated),
    chunk("IEND", new Uint8Array(0)),
  ];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

const pct = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(1)}%`;

/** Draws the last 90 daily ratio candles with an EMA 20 line and the pair's headline numbers. */
export function drawCard(candles: Candle[], facts: PairFacts): Uint8Array {
  const cv = new Canvas();
  cv.rect(0, 0, CARD_W, CARD_H, BG);

  const pairEnd = cv.text(`$${facts.a}/$${facts.b}`, 48, 40, 7, TEXT);
  cv.text("1D", pairEnd + 24, 61, 4, MUTED);
  const brand = "TRENCHVIEW.APP";
  cv.text(brand, CARD_W - 48 - textWidth(brand, 4), 51, 4, BRAND);

  const left = 48;
  const top = 120;
  const width = CARD_W - 96;
  const height = 400;
  cv.rect(left, top, width, height, PANEL);
  for (let g = 1; g < 4; g++) cv.rect(left, top + (height * g) / 4, width, 1, GRID);

  const closes = candles.map((c) => c.close);
  const line = ema(closes, 20);
  const shown = candles.slice(-90);
  const first = candles.length - shown.length;
  let lo = Infinity;
  let hi = -Infinity;
  for (const c of shown) {
    lo = Math.min(lo, c.low);
    hi = Math.max(hi, c.high);
  }
  const pad = (hi - lo) * 0.06 || hi * 0.01 || 1;
  lo -= pad;
  hi += pad;
  const yOf = (v: number) => top + height - ((v - lo) / (hi - lo)) * height;
  const slot = width / shown.length;
  const body = Math.max(2, Math.floor(slot * 0.62));

  shown.forEach((c, i) => {
    const mid = left + slot * (i + 0.5);
    const colour = c.close >= c.open ? UP : DOWN;
    cv.rect(mid - 1, yOf(c.high), 2, Math.max(1, yOf(c.low) - yOf(c.high)), colour);
    const bodyTop = yOf(Math.max(c.open, c.close));
    cv.rect(mid - body / 2, bodyTop, body, Math.max(2, yOf(Math.min(c.open, c.close)) - bodyTop), colour);
  });
  for (let i = 1; i < shown.length; i++) {
    const prev = line[first + i - 1];
    const cur = line[first + i];
    if (prev == null || cur == null) continue;
    const clampY = (v: number) => Math.min(top + height - 2, Math.max(top + 2, yOf(v)));
    cv.line(left + slot * (i - 0.5), clampY(prev), left + slot * (i + 0.5), clampY(cur), BRAND, 3);
  }

  const statsY = 556;
  cv.text("30 DAYS", 48, statsY, 3, MUTED);
  cv.text(pct(facts.chg30), 48, statsY + 34, 5, facts.chg30 >= 0 ? UP : DOWN);
  cv.text("SUPERTREND + TRAILING STOP", 400, statsY, 3, MUTED);
  cv.text(pct(facts.strategyReturn), 400, statsY + 34, 5, facts.strategyReturn >= 0 ? UP : DOWN);
  cv.text("BUY & HOLD", 930, statsY, 3, MUTED);
  cv.text(pct(facts.buyHold), 930, statsY + 34, 5, facts.buyHold >= 0 ? UP : DOWN);
  return cv.px;
}

export async function renderCard(candles: Candle[], facts: PairFacts): Promise<Uint8Array> {
  return encodePng(drawCard(candles, facts), CARD_W, CARD_H);
}
