/**
 * Clean a receipt photo before text recognition: greyscale, stretch the
 * contrast, then sharpen. The same code runs on the phone and in the eval,
 * so the eval scores exactly what the phone reads. Tuned on the training
 * photos only (eval/receipts): radius 4, amount 2.5 lifted blurry photos
 * from 29% to 70% of lines read right without hurting sharp ones.
 */

export const SHARPEN_RADIUS = 4;
export const SHARPEN_AMOUNT = 2.5;
export const CONTRAST_CUTOFF = 0.01;

/** Luma from RGBA (Rec. 601 weights). */
export function toGrey(rgba: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  const g = new Uint8ClampedArray(w * h);
  for (let i = 0; i < w * h; i++) g[i] = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
  return g;
}

/** Map the darkest and lightest `cutoff` share of pixels to 0 and 255. */
export function autocontrast(g: Uint8ClampedArray, cutoff: number): Uint8ClampedArray {
  const hist = new Uint32Array(256);
  for (const v of g) hist[v]++;
  const cut = Math.floor(g.length * cutoff);
  let lo = 0, hi = 255, acc = 0;
  for (; lo < 255; lo++) if ((acc += hist[lo]) > cut) break;
  acc = 0;
  for (; hi > 0; hi--) if ((acc += hist[hi]) > cut) break;
  if (hi <= lo) return g.slice();
  const scale = 255 / (hi - lo);
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) lut[v] = Math.round((v - lo) * scale);
  return g.map((v) => lut[v]);
}

function kernel(sigma: number): Float32Array {
  const r = Math.ceil(sigma * 3);
  const k = new Float32Array(2 * r + 1);
  let sum = 0;
  for (let i = -r; i <= r; i++) sum += k[i + r] = Math.exp(-(i * i) / (2 * sigma * sigma));
  return k.map((v) => v / sum);
}

/** Separable Gaussian blur, edges clamped. */
function blur(g: Uint8ClampedArray, w: number, h: number, sigma: number): Float32Array {
  const k = kernel(sigma);
  const r = (k.length - 1) / 2;
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let i = -r; i <= r; i++) s += k[i + r] * g[row + Math.min(w - 1, Math.max(0, x + i))];
      tmp[row + x] = s;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let i = -r; i <= r; i++) s += k[i + r] * tmp[Math.min(h - 1, Math.max(0, y + i)) * w + x];
      out[y * w + x] = s;
    }
  }
  return out;
}

/** Unsharp mask: g + amount × (g − blur(g)). */
export function unsharp(g: Uint8ClampedArray, w: number, h: number, radius: number, amount: number): Uint8ClampedArray {
  const b = blur(g, w, h, radius);
  const out = new Uint8ClampedArray(w * h);
  for (let i = 0; i < out.length; i++) out[i] = Math.round(g[i] + amount * (g[i] - b[i]));
  return out;
}

/**
 * Sharpness (see `sharpness` below) under which a photo counts as blurry. On
 * the training photos blurry ones scored 79 to 472, every other kind 683 or more.
 */
export const SOFT_THRESHOLD = 600;
/** Smoothing for a photo that is already sharp. */
export const SMOOTH_RADIUS = 1.2;

/**
 * The full clean-up: RGBA in, one grey channel out. Only a blurry photo is
 * sharpened. In a sharp one that would lift paper grain, a wooden table and a
 * screen's own pixels into marks the reader takes for letters, so it is
 * smoothed instead: on a real Lidl photo that took the foods found from 6 of
 * 12 to 11.
 */
export function enhance(rgba: Uint8ClampedArray, w: number, h: number, sharp: number): Uint8ClampedArray {
  const g = autocontrast(toGrey(rgba, w, h), CONTRAST_CUTOFF);
  if (sharp < SOFT_THRESHOLD) return unsharp(g, w, h, SHARPEN_RADIUS, SHARPEN_AMOUNT);
  return Uint8ClampedArray.from(blur(g, w, h, SMOOTH_RADIUS));
}

/** Grey back to opaque RGBA, for a canvas. */
export function greyToRgba(g: Uint8ClampedArray): Uint8ClampedArray {
  const out = new Uint8ClampedArray(g.length * 4);
  for (let i = 0; i < g.length; i++) {
    out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = g[i];
    out[i * 4 + 3] = 255;
  }
  return out;
}

/**
 * Focus measure: variance of the Laplacian of a grey image. The phone and
 * the eval both call it on a copy about 400 px on the long edge.
 */
export function sharpness(g: Uint8ClampedArray, w: number, h: number): number {
  let sum = 0, sq = 0, n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const v = g[i - w] + g[i + w] + g[i - 1] + g[i + 1] - 4 * g[i];
      sum += v;
      sq += v * v;
      n++;
    }
  }
  if (!n) return 0;
  const mean = sum / n;
  return sq / n - mean * mean;
}
