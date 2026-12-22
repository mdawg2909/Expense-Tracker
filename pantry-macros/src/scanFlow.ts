import { lineKey, parseLines, type ParseResult } from "../shared/receipt";
import { addToPantry, applyUndo, splitConfident, type UndoRecord } from "../shared/pantry";
import { forget, getLearned } from "./learned";
import type { InventoryItem } from "../shared/types";
import { ApiFailure, scanPhoto, scanText, serverStatus, type ScanResponse } from "./api";
import { ocrFirstUse, readText } from "./ocr";
import { BLUR_THRESHOLD, SOFT_THRESHOLD, deletePhoto, getPhoto, prepare, putPhoto, toBase64 } from "./photos";
import { getState, uid, update, type PhotoJob } from "./store";
import { offerUndo } from "./undo";
import { haptic } from "./haptic";

const BLURRY = {
  message: "This photo looks blurry.",
  fix: "Hold the phone about 20 cm away, tap the text to focus, and keep still. Or send it anyway.",
};

function setJob(id: string, patch: Partial<PhotoJob>) {
  update((s) => ({ photos: s.photos.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
}

/**
 * One scan session: every photo (or list) read since the queue last went
 * quiet. Its adds share one undo, so "Undo" takes back the whole scan.
 */
let session: { id: string; undo: UndoRecord; added: number } | null = null;

/** Sure items go straight into the pantry; the rest wait on Scan. */
function takeIn(res: ScanResponse, soft = false): { added: number; check: number } {
  const { sure, check } = splitConfident(res.items, { soft });
  const before = getState();
  const { inventory, undo } = addToPantry(before.inventory, sure);
  const known = new Set(before.check.map((i) => (i.raw ? lineKey(i.raw) : i.name)));
  const fresh = check.filter((i) => !known.has(i.raw ? lineKey(i.raw) : i.name));
  const batch = session?.id ?? uid();
  update((s) => ({
    inventory,
    check: [...s.check, ...fresh],
    history: [{ id: uid(), at: Date.now(), kind: res.kind, count: res.items.length, names: res.items.slice(0, 6).map((i) => i.name), dropped: leftOutAsNotFood(res.dropped), batch, added: sure.length }, ...s.history].slice(0, 50),
  }));
  if (sure.length) {
    session = session ? { id: batch, undo: { steps: [...session.undo.steps, ...undo.steps] }, added: session.added + sure.length } : { id: batch, undo, added: sure.length };
    const whole = session.undo;
    const waiting = getState().check.length;
    offerUndo(`Added ${session.added} ${session.added === 1 ? "item" : "items"}${waiting ? `. ${waiting} to check on Scan` : ""}`, () => {
      update((s) => ({ inventory: applyUndo(s.inventory, whole), history: s.history.map((h) => (h.batch === batch ? { ...h, added: 0 } : h)) }));
      session = null;
    });
    haptic();
  }
  return { added: sure.length, check: fresh.length };
}

/** Keep only lines left out as not food: till, card and total lines are not worth keeping or showing. */
const leftOutAsNotFood = (d: ScanResponse["dropped"]) => d.filter((x) => x.why === "not food" || x.why === "you said not food");

/** Put a line the last scan left out back on the Check card, and stop leaving it out. */
export function addBack(line: string) {
  forget(line);
  const items = parseLines(line, "receipt", getLearned()).items;
  const back: InventoryItem[] = (items.length ? items : [{ id: uid(), foodId: null, name: line, quantity: null, unit: null, grams: null, uncertain: true, raw: line, source: "receipt" as const }]).map((i) => ({
    ...i,
    raw: line,
    uncertain: true,
    reason: i.foodId ? `You added this back. Check it is ${i.name.toLowerCase()}.` : i.reason,
  }));
  update((s) => ({
    check: [...s.check, ...back],
    history: s.history.map((h, n) => (n === 0 && h.dropped ? { ...h, dropped: h.dropped.filter((d) => d.line !== line) } : h)),
  }));
}

/** After a scan, show what you can cook, unless something needs you on Scan. */
function maybeOpenRecipes() {
  const s = getState();
  const stuck = s.photos.some((p) => p.status === "failed" || p.status === "blurry");
  // An empty address shows Scan while the pantry is empty, so it counts as being on Scan.
  const on = location.hash.replace("#", "").split("/")[0];
  // never pull the page out from under an open sheet: someone is typing or fixing a line
  const busy = !!document.querySelector(".sheet-layer");
  if (session?.added && !stuck && !busy && (on === "" || on === "scan")) location.hash = "recipes";
}

export async function addFiles(files: FileList | File[]) {
  const list = Array.from(files);
  const start = getState().photos.length;
  for (const [n, file] of list.entries()) {
    const id = uid();
    let status: PhotoJob["status"] = "queued";
    let error: PhotoJob["error"];
    let soft = false;
    try {
      const { blob, sharpness } = await prepare(file);
      await putPhoto(id, blob);
      soft = sharpness < SOFT_THRESHOLD;
      if (sharpness < BLUR_THRESHOLD) {
        status = "blurry";
        error = BLURRY;
      }
    } catch {
      // HEIC that the browser cannot decode, or storage refused: keep the original
      await putPhoto(id, file).catch(() => undefined);
    }
    update((s) => ({ photos: [...s.photos, { id, label: `Photo ${start + n + 1}`, status, error, soft }] }));
  }
  await processQueue();
}

let running = false;
export async function processQueue() {
  if (running) return;
  running = true;
  session = null;
  let read = 0;
  try {
    let next: PhotoJob | undefined;
    while ((next = getState().photos.find((p) => p.status === "queued"))) {
      await readJob(next.id);
      read++;
    }
  } finally {
    running = false;
  }
  if (read) maybeOpenRecipes();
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
  const soft = getState().photos.find((p) => p.id === id)?.soft ?? false;
  setJob(id, { status: "reading", error: undefined, progress: 0, detail: ocrFirstUse() ? "Getting the text reader ready, first time only (about 7 MB)" : "Reading the receipt" });
  const blob = await getPhoto(id).catch(() => undefined);
  if (!blob) {
    setJob(id, { status: "failed", error: { message: "This photo could not be loaded from the phone's storage.", fix: "Remove it and add it again." } });
    return;
  }
  const done = async (res: ScanResponse) => {
    takeIn(res, soft);
    await deletePhoto(id).catch(() => undefined); // analysed: do not keep it
    update((s) => ({ photos: s.photos.filter((p) => p.id !== id) }));
  };
  try {
    // 1. Free: read the words on the phone and parse them as a receipt
    let text = "";
    try {
      let shown = -1;
      text = (
        await readText(blob, (p) => {
          // the store re-renders on every change: move the bar in steps of 2%
          const step = Math.floor(p.fraction * 50);
          if (step === shown) return;
          shown = step;
          setJob(id, { progress: p.fraction, detail: p.stage === "preparing" ? "Getting the text reader ready, first time only (about 7 MB)" : "Reading the receipt" });
        })
      ).text;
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
export async function submitText(text: string): Promise<{ added: number; check: number }> {
  const local = parseLines(text, /£\s?\d/.test(text) || (text.match(/(^|\s)\d+[.,]\d{2}(\s*[A-D])?\s*$/gm) ?? []).length >= 3 ? "receipt" : "typed", getLearned());
  session = null;
  const r = takeIn({ ...(await withLiveNutrition(local)), kind: "list", via: "parser" });
  if (r.added) maybeOpenRecipes();
  return r;
}

/** A line on the Check card, fixed or confirmed: into the pantry, with an undo. */
export function acceptChecked(item: InventoryItem) {
  const { inventory, undo } = addToPantry(getState().inventory, [{ ...item, uncertain: false, reason: undefined }]);
  update((s) => ({ inventory, check: s.check.filter((i) => i.id !== item.id) }));
  offerUndo(`Added ${item.name}`, () => update((s) => ({ inventory: applyUndo(s.inventory, undo), check: [item, ...s.check] })));
  haptic();
}

/** Take a line off the Check card (not food, or not wanted), with an undo. */
export function dropChecked(item: InventoryItem, message: string, alsoUndo?: () => void) {
  const at = getState().check.findIndex((i) => i.id === item.id);
  update((s) => ({ check: s.check.filter((i) => i.id !== item.id) }));
  offerUndo(message, () => {
    alsoUndo?.();
    update((s) => ({ check: [...s.check.slice(0, at), item, ...s.check.slice(at)] }));
  });
}
