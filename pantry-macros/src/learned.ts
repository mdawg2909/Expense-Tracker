/**
 * Corrections you make to a receipt line, kept on this device only, so the
 * same misread never needs fixing twice.
 */
import { lineKey, NOT_FOOD, type Learned } from "../shared/receipt";

const KEY = "pantry-macros:learned:v1";

export function getLearned(): Learned {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Learned;
  } catch {
    return {};
  }
}

/** Remember what a receipt line really is: a food id, or "not-food". */
export function remember(raw: string, foodId: string | typeof NOT_FOOD): void {
  const key = lineKey(raw);
  if (!key) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...getLearned(), [key]: foodId }));
  } catch {
    // storage full or blocked: the correction still applies this time
  }
}

/** Undo a correction: the line is read fresh next time. */
export function forget(raw: string): void {
  const key = lineKey(raw);
  const all = getLearned();
  if (!key || !(key in all)) return;
  delete all[key];
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* as above */
  }
}
