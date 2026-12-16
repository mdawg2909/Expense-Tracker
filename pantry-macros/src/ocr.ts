/**
 * Free text reading on the phone: Tesseract compiled to WebAssembly, served by
 * this app from /ocr. No AI model and nothing leaves the phone. The files
 * (about 7 MB) download on first use and the browser keeps them.
 */
import type { Worker } from "tesseract.js";

let worker: Promise<Worker> | null = null;
let idle: ReturnType<typeof setTimeout> | undefined;
let firstUse = !localStorage.getItem("pantry-macros:ocr-ready");

export const ocrFirstUse = () => firstUse;

async function start(): Promise<Worker> {
  if (import.meta.env.MODE === "artifact") throw new Error("The artifact copy has no photo reader.");
  const { createWorker, OEM, PSM } = await import("tesseract.js");
  const base = new URL("ocr/", document.baseURI).href;
  const w = await createWorker("eng", OEM.LSTM_ONLY, {
    workerPath: `${base}worker.min.js`,
    corePath: base,
    langPath: `${base}lang`,
    workerBlobURL: false,
  });
  // a receipt is one block of lines; keep the column gap before the price
  await w.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: "1" });
  localStorage.setItem("pantry-macros:ocr-ready", "1");
  firstUse = false;
  return w;
}

/** The text in a photo, straightened first. Throws if the reader cannot load. */
export async function readText(image: Blob): Promise<{ text: string; confidence: number }> {
  clearTimeout(idle);
  worker ??= start().catch((e) => {
    worker = null;
    throw e;
  });
  const w = await worker;
  const { data } = await w.recognize(image, { rotateAuto: true });
  // free the memory once photos stop coming
  idle = setTimeout(() => {
    void w.terminate();
    worker = null;
  }, 60_000);
  return { text: data.text, confidence: data.confidence };
}
