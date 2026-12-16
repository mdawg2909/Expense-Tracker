/** The phone's reader, run in Node: same Tesseract build, language data and settings as src/ocr.ts. */
import { createWorker, OEM, PSM } from "tesseract.js";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const LANG = join(dirname(fileURLToPath(import.meta.url)), "../node_modules/@tesseract.js-data/eng/4.0.0_best_int");

export async function readPhotos(files: string[]): Promise<{ text: string; ms: number }[]> {
  const w = await createWorker("eng", OEM.LSTM_ONLY, { langPath: LANG, gzip: true, cachePath: join(dirname(LANG), ".cache") });
  await w.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: "1" });
  const out: { text: string; ms: number }[] = [];
  for (const f of files) {
    const t = Date.now();
    const { data } = await w.recognize(f, { rotateAuto: true });
    out.push({ text: data.text, ms: Date.now() - t });
  }
  await w.terminate();
  return out;
}
