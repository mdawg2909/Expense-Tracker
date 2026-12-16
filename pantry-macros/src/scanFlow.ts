import { mergeItems, parseLines, type ParseResult } from "../shared/receipt";
import { getLearned } from "./learned";
import type { InventoryItem } from "../shared/types";
import { ApiFailure, scanPhoto, scanText, serverStatus, type ScanResponse } from "./api";
import { ocrFirstUse, readText } from "./ocr";
import { BLUR_THRESHOLD, deletePhoto, getPhoto, prepare, putPhoto, toBase64 } from "./photos";
import { getState, uid, update, type PhotoJob } from "./store";

const BLURRY = {
  message: "This photo looks blurry.",
  fix: "Hold the phone about 20 cm away, tap the text to focus, and keep still. Or send it anyway.",
};

function setJob(id: string, patch: Partial<PhotoJob>) {
  update((s) => ({ photos: s.photos.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
}

function addToReview(res: ScanResponse) {
  update((s) => {
    const prev = s.review ?? { items: [], dropped: [], kinds: [] };
    const incoming = res.items.map((i) => ({ ...i, keep: true }));
    const merged = mergeItems([...prev.items, ...incoming]).map((i) => ({ ...i, keep: (i as { keep?: boolean }).keep ?? true }));
    return {
      review: { items: merged, dropped: [...prev.dropped, ...res.dropped], kinds: [...prev.kinds, res.kind] },
      history: [{ id: uid(), at: Date.now(), kind: res.kind, count: res.items.length, names: res.items.slice(0, 6).map((i) => i.name) }, ...s.history].slice(0, 50),
    };
  });
}

export async function addFiles(files: FileList | File[]) {
  const list = Array.from(files);
  const start = getState().photos.length;
  for (const [n, file] of list.entries()) {
    const id = uid();
    let status: PhotoJob["status"] = "queued";
    let error: PhotoJob["error"];
    try {
      const { blob, sharpness } = await prepare(file);
      await putPhoto(id, blob);
      if (sharpness < BLUR_THRESHOLD) {
        status = "blurry";
        error = BLURRY;
      }
    } catch {
      // HEIC that the browser cannot decode, or storage refused: keep the original
      await putPhoto(id, file).catch(() => undefined);
    }
    update((s) => ({ photos: [...s.photos, { id, label: `Photo ${start + n + 1}`, status, error }] }));
  }
  await processQueue();
}

let running = false;
export async function processQueue() {
  if (running) return;
  running = true;
  try {
    let next: PhotoJob | undefined;
    while ((next = getState().photos.find((p) => p.status === "queued"))) await readJob(next.id);
  } finally {
    running = false;
  }
}

/** Whether the server has an AI for photos it cannot read as text. Asked once. */
let aiOnServer: Promise<boolean> | null = null;
export const serverHasAi = () =>
  (aiOnServer ??= serverStatus()
    .then((r) => r.ai)
    .catch(() => {
      aiOnServer = null;
      return false;
    }));

const NO_TEXT = {
  message: "No receipt text found in this photo.",
  fix: "For a receipt, lay it flat in good light and fill the frame with it. For a fridge or loose food, tap Type or paste and list what you have.",
};

async function readJob(id: string) {
  setJob(id, { status: "reading", error: undefined, detail: ocrFirstUse() ? "Getting the text reader ready. First time only, about 7 MB." : "Reading the text on your phone…" });
  const blob = await getPhoto(id).catch(() => undefined);
  if (!blob) {
    setJob(id, { status: "failed", error: { message: "This photo could not be loaded from the phone's storage.", fix: "Remove it and add it again." } });
    return;
  }
  const done = async (res: ScanResponse) => {
    addToReview(res);
    await deletePhoto(id).catch(() => undefined); // analysed: do not keep it
    update((s) => ({ photos: s.photos.filter((p) => p.id !== id) }));
  };
  try {
    // 1. Free: read the words on the phone and parse them as a receipt
    let text = "";
    try {
      text = (await readText(blob)).text;
      setJob(id, { detail: "Reading on your phone…" });
    } catch {
      /* the reader could not load (offline on first use): try the server */
    }
    const local = text ? parseLines(text, "receipt", getLearned()) : null;
    if (local && local.items.some((i) => i.foodId)) {
      await done({ ...(await withLiveNutrition(local)), kind: "receipt", via: "parser" });
      return;
    }
    // 2. Only if this server has an AI: a fridge or ingredients photo
    if (!(await serverHasAi())) {
      setJob(id, { status: "failed", error: text ? NO_TEXT : { message: "The text reader could not load.", fix: "Connect to the internet once so it can download, then retry. Or tap Type or paste." } });
      return;
    }
    setJob(id, { detail: "Asking the AI…" });
    await done(await scanPhoto(await toBase64(blob)));
  } catch (e) {
    const err = e instanceof ApiFailure ? e : new ApiFailure("upstream", "Something went wrong reading this photo.", "Nothing is lost. Tap retry.");
    setJob(id, { status: "failed", error: { message: err.message, fix: err.fix } });
  }
}

export function retry(id: string) {
  setJob(id, { status: "queued", error: undefined });
  void processQueue();
}

export async function removeJob(id: string) {
  await deletePhoto(id).catch(() => undefined);
  update((s) => ({ photos: s.photos.filter((p) => p.id !== id) }));
}

/**
 * The phone's reading is the answer: it knows your corrections. The server is
 * asked only for nutrition of the lines the bundled tables do not know.
 */
async function withLiveNutrition(local: ParseResult): Promise<ParseResult> {
  const unknown = local.items.filter((i) => !i.foodId && i.raw);
  if (!unknown.length) return local;
  try {
    const res = await scanText(unknown.map((i) => i.raw).join("\n"));
    const byRaw = new Map(res.items.filter((i) => i.per100g).map((i) => [i.raw, i]));
    return { ...local, items: local.items.map((i) => (i.raw && byRaw.get(i.raw) ? { ...i, per100g: byRaw.get(i.raw)!.per100g, nutritionSource: byRaw.get(i.raw)!.nutritionSource } : i)) };
  } catch {
    return local; // offline or no server: the bundled tables cover the rest
  }
}

/** Typed lists work offline: the server adds live nutrition for foods the tables lack. */
export async function submitText(text: string): Promise<string | null> {
  const local = parseLines(text, /£\d/.test(text) ? "receipt" : "typed", getLearned());
  addToReview({ ...(await withLiveNutrition(local)), kind: "list", via: "parser" });
  return null;
}

export function confirmReview() {
  const s = getState();
  if (!s.review) return;
  const kept: InventoryItem[] = s.review.items.filter((i) => i.keep).map(({ keep: _k, ...i }) => i);
  update((st) => ({ inventory: mergeItems([...st.inventory, ...kept]), review: null }));
}
