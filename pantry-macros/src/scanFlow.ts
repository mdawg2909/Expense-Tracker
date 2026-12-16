import { mergeItems, parseLines } from "../shared/receipt";
import type { InventoryItem } from "../shared/types";
import { ApiFailure, scanPhoto, scanText, type ScanResponse } from "./api";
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

async function readJob(id: string) {
  setJob(id, { status: "reading", error: undefined });
  const blob = await getPhoto(id).catch(() => undefined);
  if (!blob) {
    setJob(id, { status: "failed", error: { message: "This photo could not be loaded from the phone's storage.", fix: "Remove it and add it again." } });
    return;
  }
  try {
    const res = await scanPhoto(await toBase64(blob));
    addToReview(res);
    await deletePhoto(id).catch(() => undefined); // analysed: do not keep it
    update((s) => ({ photos: s.photos.filter((p) => p.id !== id) }));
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

/** Typed lists work offline: the server adds live nutrition when it can. */
export async function submitText(text: string): Promise<string | null> {
  try {
    addToReview(await scanText(text));
    return null;
  } catch (e) {
    const local = parseLines(text, /£\d/.test(text) ? "receipt" : "typed");
    addToReview({ ...local, kind: "list", via: "parser" });
    return e instanceof ApiFailure && e.code === "offline" ? "Read on the phone while offline. Nutrition comes from the bundled USDA table." : null;
  }
}

export function confirmReview() {
  const s = getState();
  if (!s.review) return;
  const kept: InventoryItem[] = s.review.items.filter((i) => i.keep).map(({ keep: _k, ...i }) => i);
  update((st) => ({ inventory: mergeItems([...st.inventory, ...kept]), review: null }));
}
