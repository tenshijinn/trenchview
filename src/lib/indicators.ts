// @ts-nocheck -- numeric indicator math; array indices are bounds-checked by loops
export type Candle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  /** Underlying USD quotes at the final shared sample of this candle. */
  usdA?: number;
  usdB?: number;
  usdTime?: number;
};

type N = number | null;

export function sma(a: number[], p: number): N[] {
  const o: N[] = Array(a.length).fill(null);
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += a[i];
    if (i >= p) sum -= a[i - p];
    if (i >= p - 1) o[i] = sum / p;
  }
  return o;
}

export function ema(a: N[], p: number): N[] {
  const o: N[] = Array(a.length).fill(null);
  const k = 2 / (p + 1);
  let prev: number | null = null;
  for (let i = 0; i < a.length; i++) {
    const v = a[i];
    if (v == null) {
      o[i] = prev;
      continue;
    }
    prev = prev == null ? v : v * k + prev * (1 - k);
    o[i] = prev;
  }
  return o;
}

function stdev(a: number[], p: number): N[] {
  const o: N[] = Array(a.length).fill(null);
  for (let i = p - 1; i < a.length; i++) {
    let m = 0;
    for (let j = i - p + 1; j <= i; j++) m += a[j];
    m /= p;
    let s = 0;
    for (let j = i - p + 1; j <= i; j++) s += (a[j] - m) ** 2;
    o[i] = Math.sqrt(s / p);
  }
  return o;
}

export function bollinger(a: number[], p = 20, mult = 2) {
  const mid = sma(a, p);
  const sd = stdev(a, p);
  const up: N[] = [];
  const dn: N[] = [];
  for (let i = 0; i < a.length; i++) {
    const m = mid[i];
    const s = sd[i];
    if (m == null || s == null) {
      up[i] = null;
      dn[i] = null;
    } else {
      up[i] = m + mult * s;
      dn[i] = m - mult * s;
    }
  }
  return { mid, up, dn };
}

export function rsi(a: number[], p = 14): N[] {
  const o: N[] = Array(a.length).fill(null);
  let g = 0;
  let l = 0;
  for (let i = 1; i < a.length; i++) {
    const ch = a[i] - a[i - 1];
    const up = Math.max(ch, 0);
    const dn = Math.max(-ch, 0);
    if (i <= p) {
      g += up;
      l += dn;
      if (i === p) {
        g /= p;
        l /= p;
        o[i] = 100 - 100 / (1 + (l === 0 ? 100 : g / l));
      }
    } else {
      g = (g * (p - 1) + up) / p;
      l = (l * (p - 1) + dn) / p;
      o[i] = 100 - 100 / (1 + (l === 0 ? 100 : g / l));
    }
  }
  return o;
}

export function macd(a: number[], f = 12, s = 26, sig = 9) {
  const ef = ema(a, f);
  const es = ema(a, s);
  const m: N[] = a.map((_, i) => (ef[i] == null || es[i] == null ? null : ef[i]! - es[i]!));
  const signal = ema(
    m.map((v) => (v == null ? 0 : v)),
    sig,
  ).map((v, i) => (m[i] == null ? null : v));
  const hist: N[] = m.map((v, i) => (v == null || signal[i] == null ? null : v - signal[i]!));
  return { macd: m, signal, hist };
}

function trueRange(h: number[], l: number[], c: number[]): number[] {
  const o: number[] = Array(h.length).fill(0);
  for (let i = 0; i < h.length; i++) {
    if (i === 0) {
      o[i] = h[i] - l[i];
      continue;
    }
    o[i] = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
  }
  return o;
}

function rma(a: N[], p: number): N[] {
  const o: N[] = Array(a.length).fill(null);
  let prev: number | null = null;
  let sum = 0;
  let cnt = 0;
  for (let i = 0; i < a.length; i++) {
    const v = a[i];
    if (v == null) {
      o[i] = prev;
      continue;
    }
    if (prev == null) {
      sum += v;
      cnt++;
      o[i] = cnt === p ? (prev = sum / p) : null;
    } else {
      prev = (prev * (p - 1) + v) / p;
      o[i] = prev;
    }
  }
  return o;
}

export function supertrend(h: number[], l: number[], c: number[], p = 10, mult = 3) {
  const n = c.length;
  const a = rma(trueRange(h, l, c), p);
  const st: N[] = Array(n).fill(null);
  const dir: N[] = Array(n).fill(null);
  let prevUpper: number | null = null;
  let prevLower: number | null = null;
  let prevST: number | null = null;
  for (let i = 0; i < n; i++) {
    const av = a[i];
    if (av == null) continue;
    const hl2 = (h[i] + l[i]) / 2;
    let upper = hl2 + mult * av;
    let lower = hl2 - mult * av;
    if (prevUpper != null) upper = upper < prevUpper || c[i - 1] > prevUpper ? upper : prevUpper;
    if (prevLower != null) lower = lower > prevLower || c[i - 1] < prevLower ? lower : prevLower;
    let tvDir: number;
    if (prevST == null) tvDir = 1;
    else if (prevST === prevUpper) tvDir = c[i] > upper ? -1 : 1;
    else tvDir = c[i] < lower ? 1 : -1;
    const superT = tvDir === -1 ? lower : upper;
    st[i] = superT;
    dir[i] = tvDir === -1 ? 1 : -1;
    prevUpper = upper;
    prevLower = lower;
    prevST = superT;
  }
  return { st, dir };
}

export function vwapBands(h: number[], l: number[], c: number[], v: number[], mult = 2) {
  const vw: N[] = [];
  const up: N[] = [];
  const dn: N[] = [];
  let cumPV = 0;
  let cumV = 0;
  let cumPV2 = 0;
  for (let i = 0; i < c.length; i++) {
    const tp = (h[i] + l[i] + c[i]) / 3;
    const vol = v[i] || 0;
    cumPV += tp * vol;
    cumV += vol;
    cumPV2 += tp * tp * vol;
    const vwap = cumV ? cumPV / cumV : tp;
    const varc = cumV ? Math.max(0, cumPV2 / cumV - vwap * vwap) : 0;
    const sd = Math.sqrt(varc);
    vw[i] = vwap;
    up[i] = vwap + mult * sd;
    dn[i] = vwap - mult * sd;
  }
  return { v: vw, up, dn };
}

export function adx(h: number[], l: number[], c: number[], p = 14) {
  const len = c.length;
  const tr = trueRange(h, l, c);
  const pDM: number[] = Array(len).fill(0);
  const mDM: number[] = Array(len).fill(0);
  for (let i = 1; i < len; i++) {
    const up = h[i] - h[i - 1];
    const dn = l[i - 1] - l[i];
    pDM[i] = up > dn && up > 0 ? up : 0;
    mDM[i] = dn > up && dn > 0 ? dn : 0;
  }
  const atrs = ema(tr, p);
  const pdm = ema(pDM, p);
  const mdm = ema(mDM, p);
  const pdi: N[] = [];
  const mdi: N[] = [];
  const dx: N[] = [];
  for (let i = 0; i < len; i++) {
    const at = atrs[i];
    if (at == null || at === 0) {
      pdi[i] = null;
      mdi[i] = null;
      dx[i] = null;
      continue;
    }
    pdi[i] = (100 * (pdm[i] ?? 0)) / at;
    mdi[i] = (100 * (mdm[i] ?? 0)) / at;
    const s = pdi[i]! + mdi[i]!;
    dx[i] = s ? (100 * Math.abs(pdi[i]! - mdi[i]!)) / s : 0;
  }
  const adxLine = ema(
    dx.map((v) => (v == null ? 0 : v)),
    p,
  ).map((v, i) => (dx[i] == null ? null : v));
  return { adx: adxLine, pdi, mdi };
}

export function srLevels(h: number[], l: number[], c: number[], lookback = 3, maxLevels = 6) {
  const n = c.length;
  if (n < lookback * 2 + 1) return [];
  const pivots: number[] = [];
  for (let i = lookback; i < n - lookback; i++) {
    let isHigh = true;
    let isLow = true;
    for (let j = i - lookback; j <= i + lookback; j++) {
      if (j === i) continue;
      if (h[j] > h[i]) isHigh = false;
      if (l[j] < l[i]) isLow = false;
    }
    if (isHigh) pivots.push(h[i]);
    if (isLow) pivots.push(l[i]);
  }
  if (!pivots.length) return [];
  const range = Math.max(...h) - Math.min(...l);
  const tol = range * 0.012;
  const clusters: { sum: number; n: number }[] = [];
  pivots
    .slice()
    .sort((a, b) => a - b)
    .forEach((p) => {
      const cl = clusters.find((k) => Math.abs(k.sum / k.n - p) <= tol);
      if (cl) {
        cl.sum += p;
        cl.n++;
      } else clusters.push({ sum: p, n: 1 });
    });
  return clusters
    .map((k) => ({ price: k.sum / k.n, touches: k.n }))
    .filter((k) => k.touches >= 2)
    .sort((a, b) => b.touches - a.touches)
    .slice(0, maxLevels);
}

export function autoFib(h: number[], l: number[]) {
  if (h.length < 3) return null;
  let hi = -Infinity;
  let lo = Infinity;
  let hiIdx = 0;
  let loIdx = 0;
  for (let i = 0; i < h.length; i++) {
    if (h[i] > hi) {
      hi = h[i];
      hiIdx = i;
    }
    if (l[i] < lo) {
      lo = l[i];
      loIdx = i;
    }
  }
  if (!isFinite(hi) || !isFinite(lo) || hi === lo) return null;
  const up = loIdx < hiIdx;
  const ratios = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
  const diff = hi - lo;
  const levels = ratios.map((r) => ({
    ratio: r,
    price: up ? hi - diff * r : lo + diff * r,
    label: (r * 100).toFixed(1).replace(/\.0$/, "") + "%",
  }));
  return { up, hi, lo, levels };
}
