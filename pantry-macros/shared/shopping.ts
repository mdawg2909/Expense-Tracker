/** The shopping list: one line per food, in amounts a shop sells. */
import { FOOD_BY_ID } from "./foods";
import { parseLines } from "./receipt";
import type { InventoryItem } from "./types";

export interface ShopItem {
  id: string;
  name: string;
  done: boolean;
  note?: string; // from older versions of the list
  foodId?: string;
  spice?: string; // which spice, when foodId is "spices"
  grams?: number;
  recipes?: string[]; // what it is for
  own?: boolean; // you put it here before a recipe wanted it too, so it outlives that recipe
}

export interface ShopLine {
  foodId: string | null;
  spice?: string;
  name: string;
  grams: number;
  recipe: string;
}

const uid = () => Math.random().toString(36).slice(2, 10);

/** Add what a recipe needs, topping up lines already on the list for the same food. */
export function addLines(list: ShopItem[], lines: ShopLine[]): ShopItem[] {
  const out = list.map((i) => ({ ...i }));
  for (const l of lines) {
    const same = out.find((i) => !i.done && (l.foodId && i.foodId ? i.foodId === l.foodId && i.spice === l.spice : i.name.toLowerCase() === l.name.toLowerCase()));
    if (same) {
      if (!same.recipes?.length) same.own = true;
      same.foodId ??= l.foodId ?? undefined;
      same.grams = (same.grams ?? 0) + l.grams;
      same.recipes = [...new Set([...(same.recipes ?? []), l.recipe])];
    } else out.push({ id: uid(), name: l.name, done: false, foodId: l.foodId ?? undefined, ...(l.spice ? { spice: l.spice } : {}), grams: l.grams, recipes: [l.recipe] });
  }
  return out;
}

/** Take a plan's lines off again: its share of each amount goes, and lines only it needed. */
export function removeLines(list: ShopItem[], lines: ShopLine[]): ShopItem[] {
  const out = list.map((i) => ({ ...i }));
  for (const l of lines) {
    const it = out.find((i) => !i.done && i.foodId === (l.foodId ?? undefined) && i.spice === l.spice && i.recipes?.includes(l.recipe));
    if (!it) continue;
    it.grams = Math.max(0, (it.grams ?? 0) - l.grams);
    it.recipes = it.recipes!.filter((r) => r !== l.recipe);
    if (it.own && !it.recipes.length) {
      // back to how you wrote it
      delete it.recipes;
      delete it.own;
      if (!it.grams) delete it.grams;
    }
  }
  return out.filter((i) => i.done || !i.recipes || i.recipes.length > 0);
}

const units = (grams: number, each: number) => Math.max(1, Math.ceil(grams / each - 0.15));

/** Sold by the loaf, counted by the slice in the pantry. */
const LOAF = 800;
const byTheSlice = (foodId: string) => FOOD_BY_ID[foodId]?.unitName === "slice";

/** What to buy: whole ones for things sold singly (2 limes, not 60 g), grams otherwise. */
export function buyAmount(i: Pick<ShopItem, "foodId" | "grams">): string | null {
  if (i.foodId === "spices") return "1 jar";
  if (!i.grams) return null;
  if (!i.foodId) return i.grams >= 1000 ? `${+(i.grams / 1000).toFixed(2)} kg` : `${Math.round(i.grams)} g`;
  const f = FOOD_BY_ID[i.foodId];
  if (byTheSlice(i.foodId)) return units(i.grams, LOAF) === 1 ? "1 loaf" : `${units(i.grams, LOAF)} loaves`;
  if (f?.unitGrams && f.unitName && f.unitName !== "litre") {
    const n = units(i.grams, f.unitGrams);
    return `${n} ${f.unitName === "loaf" && n > 1 ? "loaves" : `${f.unitName}${n === 1 ? "" : "s"}`}`;
  }
  return i.grams >= 1000 ? `${+(i.grams / 1000).toFixed(2)} kg` : `${Math.round(i.grams)} g`;
}

/** The list as text for the share sheet: what is left to buy, with amounts. */
export const listText = (list: ShopItem[]) =>
  list.filter((i) => !i.done).map((i) => `- ${[i.name, buyAmount(i)].filter(Boolean).join(", ")}`).join("\n");

/** Ticked food as pantry items, at least a usual pack of each, and ticked spices for the rack. */
export function bought(list: ShopItem[]): { items: InventoryItem[]; spices: string[] } {
  const items: InventoryItem[] = [];
  const spices: string[] = [];
  for (const i of list) {
    if (i.spice) spices.push(i.spice);
    const f = i.foodId ? FOOD_BY_ID[i.foodId] : undefined;
    if (!f || i.spice) continue;
    const base = { id: uid(), foodId: f.id, name: f.name, uncertain: false, source: "manual" as const };
    if (f.unitGrams && f.unitName !== "litre") {
      const n = byTheSlice(f.id) ? (units(i.grams ?? 0, LOAF) * LOAF) / f.unitGrams : units(i.grams ?? 0, f.unitGrams);
      items.push({ ...base, quantity: n, unit: "each", grams: n * f.unitGrams });
    } else {
      const g = f.pack ? Math.max(1, Math.ceil((i.grams ?? 0) / f.pack)) * f.pack : i.grams != null ? Math.round(i.grams) : null;
      items.push({ ...base, quantity: g, unit: "g", grams: g });
    }
  }
  return { items, spices };
}

/** A line typed on the list: a food it knows, with its amount, or just the words. */
export function typedLine(text: string): ShopItem {
  const it = parseLines(text, "typed").items[0];
  const plain: ShopItem = { id: uid(), name: text.trim(), done: false };
  if (!it?.foodId || it.uncertain || it.foodId === "spices") return plain;
  return { ...plain, name: it.name, foodId: it.foodId, ...(it.grams != null ? { grams: it.grams } : {}) };
}
