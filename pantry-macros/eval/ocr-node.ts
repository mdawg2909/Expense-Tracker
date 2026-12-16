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
import { enhance, greyToRgba } from "../shared/enhance";

const LANG = join(dirname(fileURLToPath(import.meta.url)), "../node_modules/@tesseract.js-data/eng/4.0.0_best_int");

/** What src/photos.ts prepare() hands the reader: cleaned, re-encoded at 0.82. */
export function prepareNode(file: string): { image: Buffer; ms: number } {
  const t = Date.now();
  const { data, width, height } = jpeg.decode(readFileSync(file), { useTArray: true, maxMemoryUsageInMB: 1024 });
  const grey = enhance(new Uint8ClampedArray(data.buffer, data.byteOffset, data.length), width, height);
  const image = jpeg.encode({ data: greyToRgba(grey), width, height }, 82).data as Buffer;
  return { image, ms: Date.now() - t };
}

export async function readPhotos(files: string[]): Promise<{ text: string; ms: number; prepMs: number }[]> {
  const w = await createWorker("eng", OEM.LSTM_ONLY, { langPath: LANG, gzip: true, cachePath: join(dirname(LANG), ".cache") });
  await w.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: "1" });
  const out: { text: string; ms: number; prepMs: number }[] = [];
  for (const f of files) {
    const { image, ms: prepMs } = prepareNode(f);
    const t = Date.now();
    const { data } = await w.recognize(image, { rotateAuto: true });
    out.push({ text: data.text, ms: Date.now() - t, prepMs });
  }
  await w.terminate();
  return out;
}
