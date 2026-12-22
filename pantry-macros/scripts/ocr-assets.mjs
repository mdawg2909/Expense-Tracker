// Copies the free photo text reader (Tesseract) into public/ocr so the app
// serves it itself: no third-party CDN, and it keeps working from the Home Screen.
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const out = fileURLToPath(new URL("../public/ocr/", import.meta.url));
const tjs = dirname(require.resolve("tesseract.js/package.json"));
const core = dirname(require.resolve("tesseract.js-core/package.json"));
const lang = dirname(require.resolve("@tesseract.js-data/eng/package.json"));

mkdirSync(join(out, "lang"), { recursive: true });
cpSync(join(tjs, "dist/worker.min.js"), join(out, "worker.min.js"));
for (const f of ["tesseract-core-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js", "tesseract-core-relaxedsimd-lstm.wasm.js"]) cpSync(join(core, f), join(out, f));
// "best_int": the accurate English model in its compact form (about 3 MB)
cpSync(join(lang, "4.0.0_best_int/eng.traineddata.gz"), join(out, "lang/eng.traineddata.gz"));
if (!existsSync(join(out, "lang/eng.traineddata.gz"))) throw new Error("OCR language data missing");
