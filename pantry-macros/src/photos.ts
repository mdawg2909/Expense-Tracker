/**
 * Photos waiting to be read live in IndexedDB so a failed upload, a closed
 * tab or a reload never loses them. They are deleted as soon as a read
 * succeeds or the user removes them: nothing is kept after analysis.
 */
import { enhance, greyToRgba, sharpness, toGrey } from "../shared/enhance";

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

/**
 * Stored as bytes plus type, not as a Blob: Safari's Private Browsing (and
 * WebKit's ephemeral sessions) refuse Blobs in IndexedDB but take bytes.
 */
type Stored = { type: string; bytes: ArrayBuffer } | Blob;
export const putPhoto = async (id: string, blob: Blob) => {
  const bytes = await blob.arrayBuffer();
  return tx("readwrite", (s) => s.put({ type: blob.type, bytes } satisfies Stored, id));
};
export const getPhoto = async (id: string): Promise<Blob | undefined> => {
  const v = await tx<Stored | undefined>("readonly", (s) => s.get(id));
  if (!v) return undefined;
  return v instanceof Blob ? v : new Blob([v.bytes], { type: v.type }); // a Blob from an older version
};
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

/** Sharpness of the photo as taken, on a copy about 400 px on the long edge (shared/enhance.ts). */
function laplacianVariance(src: CanvasRenderingContext2D, w: number, h: number): number {
  const s = Math.min(1, 400 / Math.max(w, h));
  const W = Math.max(3, Math.round(w * s));
  const H = Math.max(3, Math.round(h * s));
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.drawImage(src.canvas, 0, 0, W, H);
  return sharpness(toGrey(g.getImageData(0, 0, W, H).data, W, H), W, H);
}

/** Under this the photo is too blurred to read: say so and offer a retake. */
export const BLUR_THRESHOLD = 60;
/**
 * Under this it reads, but less reliably: everything it finds waits to be
 * checked instead of going straight in. On the training photos blurry ones
 * scored 79 to 472 and every other condition 683 or more; among their sure
 * items 20 of 153 were wrong against 6 of 259 for the rest.
 */
export const SOFT_THRESHOLD = 600;

export async function toBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}
