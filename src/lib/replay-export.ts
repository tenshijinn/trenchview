/**
 * Saves a candle replay as an MP4 or GIF sized for X. Browser-only: call from an event handler.
 * Frames are painted by the caller onto a canvas, one replay step at a time, so the clip
 * never depends on real-time screen recording.
 */
import { fitClipSize, X_LIMITS, type ClipPlan } from "./chart-replay";

export type FramePainter = (frame: number, ctx: CanvasRenderingContext2D, width: number, height: number) => Promise<void>;
export type ClipJob = {
  /** Source size in CSS pixels; the clip keeps this shape. */
  width: number;
  height: number;
  plan: ClipPlan;
  paint: FramePainter;
  onProgress: (done: number) => void;
  signal: AbortSignal;
};

const AVC_CODECS = ["avc1.640028", "avc1.4d0028", "avc1.42e028"];
const VIDEO_BITRATE = 5_000_000;
const GIF_WIDTHS = [720, 560, 420, 320];

const stopIfCancelled = (signal: AbortSignal) => {
  if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
};

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Couldn't prepare the clip.");
  return { canvas, ctx };
}

/** Loads an image for clip painting. Same-origin assets keep the canvas exportable. */
export function loadClipImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

/** Prepares the brand watermark greyscale, like the chart's own background watermark. */
export function makeWatermark(image: HTMLImageElement, intrinsicWidth: number, intrinsicHeight: number, width = 1240): HTMLCanvasElement {
  const height = Math.max(1, Math.round(width * (intrinsicHeight / intrinsicWidth)));
  const { canvas, ctx } = makeCanvas(width, height);
  ctx.filter = "grayscale(1)";
  ctx.drawImage(image, 0, 0, width, height);
  ctx.filter = "none";
  return canvas;
}

async function videoConfig(width: number, height: number, fps: number): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") return null;
  for (const codec of AVC_CODECS) {
    const config: VideoEncoderConfig = { codec, width, height, bitrate: VIDEO_BITRATE, framerate: fps, avc: { format: "avc" } };
    try {
      if ((await VideoEncoder.isConfigSupported(config)).supported) return config;
    } catch {
      /* try the next profile */
    }
  }
  return null;
}

function videoSize(job: Pick<ClipJob, "width" | "height">) {
  return fitClipSize(job.width, job.height, Math.min(1280, Math.max(640, job.width * 2)), X_LIMITS.videoMaxHeight);
}

/** Whether this browser can write the H.264 MP4 that X accepts. */
export async function canSaveMp4(job: Pick<ClipJob, "width" | "height" | "plan">) {
  const size = videoSize(job);
  return (await videoConfig(size.width, size.height, job.plan.fps)) !== null;
}

export async function saveMp4(job: ClipJob): Promise<Blob> {
  const { plan, signal } = job;
  if (plan.seconds > X_LIMITS.videoSeconds) throw new Error("This replay is too long for X.");
  const size = videoSize(job);
  const config = await videoConfig(size.width, size.height, plan.fps);
  if (!config) throw new Error("This browser can't save MP4 video.");
  const { Muxer, ArrayBufferTarget } = await import("mp4-muxer");
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({ target, video: { codec: "avc", width: size.width, height: size.height, frameRate: plan.fps }, fastStart: "in-memory" });
  let failure: unknown = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => { failure = e; },
  });
  encoder.configure(config);
  const { canvas, ctx } = makeCanvas(size.width, size.height);
  const frameMicros = 1_000_000 / plan.fps;
  let written = 0;
  const push = async () => {
    const frame = new VideoFrame(canvas, { timestamp: Math.round(written * frameMicros), duration: Math.round(frameMicros) });
    encoder.encode(frame, { keyFrame: written % (plan.fps * 2) === 0 });
    frame.close();
    written += 1;
    if (encoder.encodeQueueSize > 6) await new Promise<void>((resolve) => encoder.addEventListener("dequeue", () => resolve(), { once: true }));
  };
  try {
    for (let i = 0; i < plan.offsets.length; i++) {
      stopIfCancelled(signal);
      if (failure) throw failure;
      await job.paint(i, ctx, size.width, size.height);
      await push();
      job.onProgress((i + 1) / plan.offsets.length);
    }
    for (let i = 0; i < plan.holdFrames; i++) await push();
    await encoder.flush();
    if (failure) throw failure;
    muxer.finalize();
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
  const blob = new Blob([target.buffer], { type: "video/mp4" });
  if (blob.size > X_LIMITS.videoBytes) throw new Error("This replay is too large for X.");
  return blob;
}

export async function saveGif(job: ClipJob): Promise<Blob> {
  const { plan, signal } = job;
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
  const delay = Math.round(1000 / plan.fps);
  // Start at the largest size and step down only when the file would pass X's GIF limit.
  for (const maxWidth of GIF_WIDTHS) {
    const size = fitClipSize(job.width, job.height, Math.min(maxWidth, X_LIMITS.gifMaxWidth), X_LIMITS.gifMaxHeight);
    const { ctx } = makeCanvas(size.width, size.height);
    const gif = GIFEncoder();
    let tooLarge = false;
    for (let i = 0; i < plan.offsets.length; i++) {
      stopIfCancelled(signal);
      await job.paint(i, ctx, size.width, size.height);
      const { data } = ctx.getImageData(0, 0, size.width, size.height);
      const palette = quantize(data, 256);
      const last = i === plan.offsets.length - 1;
      gif.writeFrame(applyPalette(data, palette), size.width, size.height, { palette, delay: last ? 2000 : delay });
      job.onProgress((i + 1) / plan.offsets.length);
      if (gif.bytesView().byteLength > X_LIMITS.gifBytes) {
        tooLarge = true;
        break;
      }
    }
    if (tooLarge) continue;
    gif.finish();
    const bytes = gif.bytes();
    if (bytes.byteLength <= X_LIMITS.gifBytes) return new Blob([bytes.slice().buffer], { type: "image/gif" });
  }
  throw new Error("This replay is too long for a GIF on X. Start closer to the end, or save a video.");
}

export type FrameLayers = {
  /** Source size in CSS pixels (chart width, and header + panes height). */
  width: number;
  height: number;
  headerHeight: number;
  background: string;
  text: string;
  title: string;
  detail: string;
  brand: string;
  /** Brand watermark painted behind the candles, in CSS pixels below the header. */
  watermark: { image: CanvasImageSource; width: number; height: number } | null;
  /** Canvases to stack, positioned in CSS pixels below the header. */
  layers: { image: CanvasImageSource; x: number; y: number; width: number; height: number }[];
  pnl: { text: string; color: string; right: number; bottom: number } | null;
};

/** Paints one clip frame: header, the chart canvases and the PnL readout. */
export function paintFrame(ctx: CanvasRenderingContext2D, outWidth: number, outHeight: number, f: FrameLayers) {
  const sx = outWidth / f.width;
  const sy = outHeight / f.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = f.background;
  ctx.fillRect(0, 0, outWidth, outHeight);
  ctx.imageSmoothingQuality = "high";
  if (f.watermark) {
    // Same placement and treatment as the chart's own background watermark: centred behind the bars.
    const w = Math.min(f.width * 0.62, 620, f.width - 48);
    const h = w * (f.watermark.height / f.watermark.width);
    const x = (f.width - w) / 2;
    const y = f.headerHeight + (f.height - f.headerHeight - h) / 2;
    ctx.globalAlpha = 0.33;
    ctx.drawImage(f.watermark.image, x * sx, y * sy, w * sx, h * sy);
    ctx.globalAlpha = 1;
  }
  for (const l of f.layers) {
    if (l.width <= 0 || l.height <= 0) continue;
    ctx.drawImage(l.image, l.x * sx, (f.headerHeight + l.y) * sy, l.width * sx, l.height * sy);
  }
  ctx.setTransform(sx, 0, 0, sy, 0, 0);
  const mono = "'IBM Plex Mono', ui-monospace, monospace";
  const mid = f.headerHeight / 2 + 1;
  ctx.textBaseline = "middle";
  ctx.fillStyle = f.text;
  ctx.textAlign = "left";
  ctx.font = `700 17px ${mono}`;
  ctx.fillText(f.title, 14, mid);
  const titleWidth = ctx.measureText(f.title).width;
  ctx.font = `500 12px ${mono}`;
  ctx.globalAlpha = 0.65;
  if (14 + titleWidth + 12 + ctx.measureText(f.detail).width < f.width - 150) ctx.fillText(f.detail, 14 + titleWidth + 12, mid);
  ctx.textAlign = "right";
  ctx.fillText(f.brand, f.width - 14, mid);
  ctx.globalAlpha = 1;
  if (f.pnl) {
    ctx.font = `700 18px ${mono}`;
    const valueWidth = ctx.measureText(f.pnl.text).width;
    ctx.font = `600 11px ${mono}`;
    const labelWidth = ctx.measureText("PnL").width;
    const w = labelWidth + valueWidth + 30;
    const h = 34;
    const x = f.width - f.pnl.right - w;
    const y = f.height - f.pnl.bottom - h;
    ctx.fillStyle = f.background;
    ctx.strokeStyle = f.pnl.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 9);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = "left";
    ctx.fillStyle = f.text;
    ctx.globalAlpha = 0.65;
    ctx.fillText("PnL", x + 10, y + h / 2 + 1);
    ctx.globalAlpha = 1;
    ctx.font = `700 18px ${mono}`;
    ctx.fillStyle = f.pnl.color;
    ctx.fillText(f.pnl.text, x + 10 + labelWidth + 10, y + h / 2 + 1);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

export function downloadClip(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
