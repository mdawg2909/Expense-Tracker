/** What to use first. Days are careful guesses for a UK fridge; the date on the pack always wins. */
import { daysBetween } from "./diary";
import { FOOD_BY_ID } from "./foods";
import type { InventoryItem } from "./types";

/** Days a food usually keeps once it is home. Not listed: cupboard and frozen food, which can wait. */
const KEEPS: Record<string, number> = {
  "chicken-breast": 2, "chicken-thigh": 2, "beef-mince-5": 2, "beef-mince-10": 2, "turkey-mince": 2, salmon: 2, cod: 2, prawns: 2, ham: 5, tofu: 7,
  spinach: 4, lettuce: 5, mushrooms: 5, blueberries: 5, coriander: 5, bananas: 5, avocado: 4, "spring-onions": 7, cucumber: 7, tomatoes: 7, broccoli: 6, "green-beans": 6, courgette: 7, "red-pepper": 9, cauliflower: 8,
  carrots: 21, "sweet-potato": 21, potatoes: 21, apples: 21, ginger: 21, lemon: 21, lime: 21, "red-onion": 30, "butternut-squash": 30,
  "greek-yogurt-0": 7, "milk-semi": 6, "cottage-cheese": 6, mozzarella: 7, "cream-cheese-light": 10, feta: 14, cheddar: 28, eggs: 21,
  "white-bread": 5, "wholemeal-bread": 5, pitta: 5, naan: 5, "tortilla-wraps": 10,
};
const SOON = 2;

/** Days until a food is best used, or null when there is no telling or no hurry. */
export function daysLeft(i: InventoryItem, now: number): number | null {
  const keeps = i.foodId ? KEEPS[i.foodId] : undefined;
  if (!keeps || i.frozen || !i.addedAt) return null;
  return keeps - daysBetween(i.addedAt, now);
}

export const isSoon = (i: InventoryItem, now: number) => {
  const d = daysLeft(i, now);
  return d != null && d <= SOON;
};

/** Foods worth cooking first, soonest first. */
export const soonIds = (inventory: InventoryItem[], now: number): string[] =>
  inventory.filter((i) => isSoon(i, now)).sort((a, b) => daysLeft(a, now)! - daysLeft(b, now)!).map((i) => i.foodId!);

export function freshNote(i: InventoryItem, now: number): string | null {
  const d = daysLeft(i, now);
  if (d == null || d > SOON) return null;
  return d < 0 ? "Check the date on the pack" : d === 0 ? "Best used today" : d === 1 ? "Best used by tomorrow" : `Best used in ${d} days`;
}

export interface Shelf {
  label: string;
  items: InventoryItem[];
}

const ORDER = ["Meat, fish and protein", "Fruit and veg", "Dairy", "Cupboard", "Not in the food tables"];
const PRODUCE = new Set(["sweet-potato", "potatoes", "garlic", "ginger", "lemon", "lime", "coriander", "avocado"]);
const TINS = new Set(["chopped-tomatoes", "sweetcorn", "pineapple"]);

function shelfOf(i: InventoryItem): string {
  const f = i.foodId ? FOOD_BY_ID[i.foodId] : undefined;
  if (!f) return ORDER[4];
  if (PRODUCE.has(f.id)) return ORDER[1];
  if (TINS.has(f.id)) return ORDER[3];
  return f.role === "protein" ? ORDER[0] : f.role === "veg" || f.role === "fruit" ? ORDER[1] : f.role === "dairy" ? ORDER[2] : ORDER[3];
}

/** The pantry as you would look for things: by shelf, then by name. Empty shelves are left out. */
export function shelves(items: InventoryItem[]): Shelf[] {
  return ORDER.map((label) => ({ label, items: items.filter((i) => shelfOf(i) === label).sort((a, b) => a.name.localeCompare(b.name)) })).filter((s) => s.items.length);
}
