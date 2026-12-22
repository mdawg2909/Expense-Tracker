import { daysLeft } from "./fresh";
import type { InventoryItem, Recipe } from "./types";

/**
 * Sure: matched to a food, has an amount, and nothing about it was flagged.
 * Everything else waits on Scan for one tap. A soft photo sends it all there.
 */
export function splitConfident(items: InventoryItem[], opts: { soft?: boolean } = {}): { sure: InventoryItem[]; check: InventoryItem[] } {
  const sure: InventoryItem[] = [];
  const check: InventoryItem[] = [];
  for (const i of items) {
    const ok = !opts.soft && i.foodId != null && !i.uncertain && (i.grams != null || i.quantity != null);
    (ok ? sure : check).push(i);
  }
  return { sure, check };
}

/** What one add did to the pantry, so it can be taken back. */
export interface UndoRecord {
  steps: { id: string; wasNew: boolean; quantity: number | null; grams: number | null }[];
}

const sum = (a: number | null, b: number | null) => (a != null && b != null ? a + b : a ?? b);

/** Add items, merging into food you already have (same food, same unit). */
export function addToPantry(inventory: InventoryItem[], items: InventoryItem[], now = Date.now()): { inventory: InventoryItem[]; undo: UndoRecord } {
  const out = inventory.map((i) => ({ ...i }));
  const steps: UndoRecord["steps"] = [];
  for (const it of items) {
    const same = it.foodId ? out.find((o) => o.foodId === it.foodId && o.unit === it.unit && !o.frozen === !it.frozen && (it.foodId !== "spices" || o.name === it.name)) : undefined;
    if (same) {
      // topped up: the older pack still goes first, unless it must be long gone
      if ((daysLeft(same, now) ?? 0) < 0) same.addedAt = now;
      same.quantity = sum(same.quantity, it.quantity);
      same.grams = sum(same.grams, it.grams);
      steps.push({ id: same.id, wasNew: false, quantity: it.quantity, grams: it.grams });
    } else {
      out.push({ ...it, addedAt: it.addedAt ?? now });
      steps.push({ id: it.id, wasNew: true, quantity: it.quantity, grams: it.grams });
    }
  }
  return { inventory: out, undo: { steps } };
}

/**
 * Take back one add. Items it created go, even if you edited them since;
 * amounts it merged into older items come off again. Nothing else changes.
 */
export function applyUndo(inventory: InventoryItem[], undo: UndoRecord): InventoryItem[] {
  const created = new Set(undo.steps.filter((s) => s.wasNew).map((s) => s.id));
  let out = inventory.filter((i) => !created.has(i.id)).map((i) => ({ ...i }));
  for (const s of undo.steps) {
    if (s.wasNew) continue;
    const it = out.find((i) => i.id === s.id);
    if (!it) continue;
    if (it.quantity != null && s.quantity != null) it.quantity -= s.quantity;
    if (it.grams != null && s.grams != null) it.grams -= s.grams;
    if ((it.quantity != null && it.quantity <= 0) || (it.grams != null && it.grams <= 0)) out = out.filter((i) => i !== it);
  }
  return out;
}

/** Take what a recipe used out of the pantry. Food with no known weight is left alone. */
export function takeOut(inventory: InventoryItem[], recipe: Recipe, servings: number): InventoryItem[] {
  const need = new Map<string, number>();
  for (const i of recipe.ingredients) if (i.foodId) need.set(i.foodId, (need.get(i.foodId) ?? 0) + i.grams * servings);
  const out: InventoryItem[] = [];
  for (const it of inventory) {
    const want = it.foodId ? need.get(it.foodId) ?? 0 : 0;
    if (!want || it.grams == null) {
      out.push(it);
      continue;
    }
    const used = Math.min(want, it.grams);
    need.set(it.foodId!, want - used);
    const grams = Math.round(it.grams - used);
    if (grams < 5) continue; // a scraping is not worth keeping on the list
    const quantity = it.quantity == null ? null : it.unit === "each" ? Math.max(0.5, Math.round((it.quantity * grams * 2) / it.grams) / 2) : Math.round((it.quantity * grams) / it.grams);
    out.push({ ...it, grams, quantity });
  }
  return out;
}
