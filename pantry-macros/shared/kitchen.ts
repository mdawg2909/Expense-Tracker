/** A recipe as the person cooking reads it, and finding one in the list. */
import { householdAmount } from "./measure";
import { spiceIn, spoons } from "./spices";
import type { InventoryItem, Recipe } from "./types";

export interface IngredientRow {
  name: string;
  amount: string; // "150 g", or "½ tsp" for a spice
  also?: string; // the same amount as a kitchen counts it: "2 eggs"
  cooked?: string; // its weight once cooked
  tag?: "Buy" | "Staple";
}

const weight = (g: number) => (g <= 0 ? "some" : g >= 1000 ? `${+(g / 1000).toFixed(2)} kg` : g < 2 ? "under 2 g" : `${Math.round(g)} g`);

/** Every ingredient for this many servings, with the spice blend written out jar by jar. */
export function ingredientRows(r: Recipe, servings: number): IngredientRow[] {
  return r.ingredients.flatMap((i): IngredientRow[] => {
    const tag = i.extra ? ("Buy" as const) : i.staple ? ("Staple" as const) : undefined;
    if (i.foodId === "spices" && r.spices?.length) return r.spices.map((s) => ({ name: s.name, amount: spoons(s.tsp * servings), tag: s.buy ? "Buy" : "Staple" }));
    const grams = i.grams * servings;
    const also = householdAmount(i.foodId, grams) ?? undefined;
    // salt and pepper are pinched, not weighed
    if (grams < 5 && i.staple && also) return [{ name: i.name, amount: also, tag }];
    return [{ name: i.name, amount: weight(grams), also, cooked: i.cookedGrams ? `${weight(i.cookedGrams * servings)} cooked` : undefined, tag }];
  });
}

export type When = "any" | "breakfast" | "lunch" | "dinner" | "quick";
export const WHENS: { id: When; label: string }[] = [
  { id: "any", label: "Any meal" },
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "dinner", label: "Dinner" },
  { id: "quick", label: "20 min or less" },
];

const textOf = (r: Recipe) =>
  [r.title, r.summary, r.cuisine, ...r.ingredients.filter((i) => i.foodId !== "spices").map((i) => i.name), ...(r.spices ?? []).map((s) => s.name)].join(" ").toLowerCase();

/** Every word typed must start a word of the title, cuisine, ingredients or spices. */
export function findRecipes(recipes: Recipe[], query: string, when: When): Recipe[] {
  const words = query.toLowerCase().split(/[^a-z0-9%]+/).filter(Boolean);
  return recipes.filter((r) => {
    if (when === "quick" ? r.minutes > 20 : when !== "any" && !r.meal?.includes(when)) return false;
    if (!words.length) return true;
    const text = ` ${textOf(r).replace(/[^a-z0-9%]+/g, " ")}`;
    return words.every((w) => text.includes(` ${w}`));
  });
}

/** Grams of a food in the pantry; no weight known counts as plenty. */
export const heldOf = (inventory: InventoryItem[], foodId: string | null) => {
  const held = foodId ? inventory.filter((i) => i.foodId === foodId) : [];
  return held.some((i) => i.grams == null) ? Infinity : held.reduce((a, i) => a + (i.grams ?? 0), 0);
};

/** Food you have, but not enough of for this many servings. Things to buy anyway are not repeated here. */
export function shortfall(r: Recipe, servings: number, inventory: InventoryItem[]): { foodId: string; name: string; grams: number }[] {
  return r.ingredients
    .filter((i) => i.foodId && !i.extra && !i.staple)
    .map((i) => ({ foodId: i.foodId!, name: i.name, grams: Math.round(i.grams * servings - heldOf(inventory, i.foodId)) }))
    .filter((s) => s.grams >= 5);
}

/** A recipe kept from earlier, with "Buy" and "Staple" as they stand today. */
export function refreshed(r: Recipe, inventory: InventoryItem[], staples: string[], rack: string[]): Recipe {
  if (r.origin === "mine") return r;
  const ingredients = r.ingredients.map((i) => {
    if (!i.foodId || i.foodId === "spices") return i;
    const fromInventory = heldOf(inventory, i.foodId) >= i.grams / 2 && inventory.some((x) => x.foodId === i.foodId);
    const staple = !fromInventory && staples.includes(i.foodId);
    return { ...i, fromInventory, staple, extra: !fromInventory && !staple };
  });
  const jars = new Set([...rack, ...inventory.filter((i) => i.foodId === "spices").map((i) => spiceIn(i.name)?.id)]);
  const spices = r.spices?.map(({ buy: _was, ...s }) => (jars.has(s.id) ? s : { ...s, buy: true }));
  return { ...r, ingredients, ...(spices ? { spices } : {}), extras: [...ingredients.filter((i) => i.extra).map((i) => i.name), ...(spices ?? []).filter((s) => "buy" in s).map((s) => s.name)] };
}
