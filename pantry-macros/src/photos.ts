/**
 * Photos waiting to be read live in IndexedDB so a failed upload, a closed
 * tab or a reload never loses them. They are deleted as soon as a read
 * succeeds or the user removes them: nothing is kept after analysis.
 */
import { enhance, greyToRgba } from "../shared/enhance";

const DB = "pantry-macros-photos";
const STORE = "pending";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const r = fn(db.transaction(STORE, mode).objectStore(STORE));
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export const putPhoto = (id: string, blob: Blob) => tx("readwrite", (s) => s.put(blob, id));
export const getPhoto = (id: string) => tx<Blob | undefined>("readonly", (s) => s.get(id));
export const deletePhoto = (id: string) => tx("readwrite", (s) => s.delete(id));

/**
 * Downscale to 2000 px on the long edge, clean it up for reading
 * (shared/enhance.ts: grey, contrast, sharpen) and encode as JPEG.
 * Sharpness is scored on the photo as taken, before sharpening.
 */
export async function prepare(file: Blob): Promise<{ blob: Blob; sharpness: number }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  const sharpness = laplacianVariance(ctx, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  img.data.set(greyToRgba(enhance(img.data, w, h)));
  ctx.putImageData(img, 0, 0);
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("encode failed"))), "image/jpeg", 0.82));
  return { blob, sharpness };
}

/**
 * Variance of the Laplacian on a 400 px grey copy: a standard focus measure.
 * Under ~60 is usually too soft to read receipt text.
 */
function laplacianVariance(src: CanvasRenderingContext2D, w: number, h: number): number {
  const s = Math.min(1, 400 / Math.max(w, h));
  const W = Math.max(3, Math.round(w * s));
  const H = Math.max(3, Math.round(h * s));
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.drawImage(src.canvas, 0, 0, W, H);
  const { data } = g.getImageData(0, 0, W, H);
  const grey = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) grey[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  let sum = 0;
  let sq = 0;
  let n = 0;
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      const v = grey[i - W] + grey[i + W] + grey[i - 1] + grey[i + 1] - 4 * grey[i];
      sum += v;
      sq += v * v;
      n++;
    }
  }
  const mean = sum / n;
  return sq / n - mean * mean;
}

export const BLUR_THRESHOLD = 60;

export async function toBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}
