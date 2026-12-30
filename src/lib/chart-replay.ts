/**
 * Candle replay: the chart shows only the candles up to a chosen time, so indicators,
 * the backtest and its PnL are recomputed from exactly what was known at that candle.
 */

/** X (Twitter) upload limits for standard accounts; saved clips are planned to stay inside them. */
export const X_LIMITS = {
  videoBytes: 512 * 1024 * 1024,
  videoSeconds: 140,
  videoMaxWidth: 1920,
  videoMaxHeight: 1200,
  gifBytes: 15 * 1024 * 1024,
  gifFrames: 350,
  gifMaxWidth: 1280,
  gifMaxHeight: 1080,
} as const;

export const REPLAY_SPEEDS = [1, 2, 5, 10] as const;
/** Milliseconds between candles at 1× speed. */
export const REPLAY_BASE_MS = 420;
/** Replay never hides everything: indicators need at least two candles. */
export const REPLAY_MIN_INDEX = 1;

type Timed = { time: number };

/** Index of the last candle visible at `time`; the newest candle when replay has no cut. */
export function replayIndex(candles: readonly Timed[], time: number | null): number {
  const last = candles.length - 1;
  if (time == null || last < 0) return last;
  let lo = 0;
  let hi = last;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if ((candles[mid]?.time ?? Infinity) <= time) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return Math.min(last, Math.max(REPLAY_MIN_INDEX, found));
}

/** The candles revealed so far. Returns the same array when nothing is hidden. */
export function cutCandles<T extends Timed>(candles: T[], time: number | null): T[] {
  const index = replayIndex(candles, time);
  return index >= candles.length - 1 ? candles : candles.slice(0, index + 1);
}

export type ClipKind = "mp4" | "gif";
export type ClipPlan = {
  /** Candle offsets from the clip's first candle, one per frame; always ends on the last candle. */
  offsets: number[];
  fps: number;
  /** Extra frames (video) that keep the final candle on screen. */
  holdFrames: number;
  /** Total running time in seconds, including the hold. */
  seconds: number;
};

const CLIP = {
  mp4: { fps: 20, maxFrames: 600, holdSeconds: 2 },
  gif: { fps: 14, maxFrames: 240, holdSeconds: 2 },
} as const;

/** Chooses which candles become frames so a long replay still fits X's length and frame limits. */
export function clipPlan(candleCount: number, kind: ClipKind): ClipPlan {
  const { fps, maxFrames, holdSeconds } = CLIP[kind];
  const count = Math.max(0, Math.floor(candleCount));
  const stride = Math.max(1, Math.ceil(count / maxFrames));
  const offsets: number[] = [];
  for (let i = 0; i < count; i += stride) offsets.push(i);
  if (count > 0 && offsets[offsets.length - 1] !== count - 1) offsets.push(count - 1);
  const holdFrames = kind === "mp4" ? fps * holdSeconds : 0;
  const seconds = kind === "mp4" ? (offsets.length + holdFrames) / fps : offsets.length / fps + holdSeconds;
  return { offsets, fps, holdFrames, seconds };
}

/** Largest even-sided size with the source's shape that fits inside the given box. */
export function fitClipSize(width: number, height: number, maxWidth: number, maxHeight: number) {
  const scale = Math.min(maxWidth / width, maxHeight / height);
  const even = (v: number) => Math.max(2, Math.floor(v / 2) * 2);
  return { width: even(width * scale), height: even(height * scale), scale };
}

export const pnlText = (value: number) => `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
