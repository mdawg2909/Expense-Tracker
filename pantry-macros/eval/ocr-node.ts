/**
 * The phone's reader, run in Node: the same clean-up (shared/enhance.ts),
 * JPEG quality, Tesseract build, language data and settings as src/photos.ts
 * and src/ocr.ts.
 */
import { createWorker, OEM, PSM } from "tesseract.js";
import jpeg from "jpeg-js";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { enhance, greyToRgba, sharpness, toGrey } from "../shared/enhance";

const LANG = join(dirname(fileURLToPath(import.meta.url)), "../node_modules/@tesseract.js-data/eng/4.0.0_best_int");

/** Area-average a grey image down to about 400 px on the long edge, as the phone's canvas does. */
function shrink(g: Uint8ClampedArray, w: number, h: number): { g: Uint8ClampedArray; w: number; h: number } {
  const k = Math.max(1, Math.round(Math.max(w, h) / 400));
  const W = Math.floor(w / k), H = Math.floor(h / k);
  const out = new Uint8ClampedArray(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let s = 0;
    for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) s += g[(y * k + dy) * w + x * k + dx];
    out[y * W + x] = s / (k * k);
  }
  return { g: out, w: W, h: H };
}

/** What src/photos.ts prepare() hands the reader: cleaned, re-encoded at 0.82; sharpness as taken. */
export function prepareNode(file: string): { image: Buffer; ms: number; sharpness: number } {
  const t = Date.now();
  const { data, width, height } = jpeg.decode(readFileSync(file), { useTArray: true, maxMemoryUsageInMB: 1024 });
  const rgba = new Uint8ClampedArray(data.buffer, data.byteOffset, data.length);
  const small = shrink(toGrey(rgba, width, height), width, height);
  const sharp = sharpness(small.g, small.w, small.h);
  const grey = enhance(rgba, width, height, sharp);
  const image = jpeg.encode({ data: greyToRgba(grey), width, height }, 82).data as Buffer;
  return { image, ms: Date.now() - t, sharpness: sharp };
}

export async function readPhotos(files: string[]): Promise<{ text: string; ms: number; prepMs: number; sharpness: number; confidence: number }[]> {
  const w = await createWorker("eng", OEM.LSTM_ONLY, { langPath: LANG, gzip: true, cachePath: join(dirname(LANG), ".cache") });
  await w.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: "1" });
  const out: { text: string; ms: number; prepMs: number; sharpness: number; confidence: number }[] = [];
  for (const f of files) {
    const { image, ms: prepMs, sharpness: sharp } = prepareNode(f);
    const t = Date.now();
    const { data } = await w.recognize(image, { rotateAuto: true });
    out.push({ text: data.text, ms: Date.now() - t, prepMs, sharpness: sharp, confidence: data.confidence });
  }
  await w.terminate();
  return out;
}
