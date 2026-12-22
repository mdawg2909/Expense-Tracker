import { FOOD_BY_ID, macrosFor, addMacros, sourceLabel, type Macros, ZERO } from "./foods";
import { fitGrams, type FitVar } from "./fit";
import { fitAgainst } from "./macros";
import type { InventoryItem, Recipe, RecipeIngredient, RecipeStep } from "./types";
import { cap, kitchenName, slotFor, type Template } from "./templates/kit";
import { TEMPLATES } from "./templates";
import { honest } from "./mentions";
import { nameSpices, spiceIn } from "./spices";

export { kitchenName, slotFor, type Slot, type Template, type Meal, type Cuisine } from "./templates/kit";
export { TEMPLATES };

const shortName = (r: { foodId: string; name: string } | null) => (r ? kitchenName(r.foodId, r.name) : "");

export interface EngineInput {
  inventory: InventoryItem[];
  staples: string[]; // food ids always available
  target: Macros; // per serving
  tolerance: number;
  allowExtras: boolean;
  maxExtras?: number;
  /** Spice ids on the rack. Left out: every spice counts as there. */
  spices?: string[];
  /** Every recipe, buying whatever is missing: for choosing what to shop for. */
  browse?: boolean;
  /** Food ids never to use. */
  avoid?: Set<string>;
  /** People to feed: the pantry has to stretch to this many plates. Default 1. */
  servings?: number;
}

type Resolved = { foodId: string; name: string; per100g: Macros; source: string; fromInventory: boolean; staple: boolean; extra: boolean; available: number | null };

function resolver(input: EngineInput) {
  const inv = new Map<string, InventoryItem>();
  const plates = Math.max(1, input.servings ?? 1);
  for (const it of input.inventory) {
    if (!it.foodId) continue;
    const was = inv.get(it.foodId);
    // the same food held twice (3 eggs and 300 g of eggs) counts together
    inv.set(it.foodId, was ? { ...it, grams: was.grams == null || it.grams == null ? null : was.grams + it.grams } : it);
  }
  /** The first food on hand, in enough quantity for what the slot needs of it. */
  return (ids: string[], allowBuy: boolean, need: (id: string) => number = () => 0): Resolved | null => {
    ids = input.avoid ? ids.filter((id) => !input.avoid!.has(id)) : ids;
    for (const id of ids) {
      const it = inv.get(id);
      const food = FOOD_BY_ID[id];
      if (it && food && (it.grams == null || it.grams / plates >= need(id))) return { foodId: id, name: food.name, per100g: it.per100g ?? food.per100g, source: it.nutritionSource ?? sourceLabel(food), fromInventory: true, staple: false, extra: false, available: it.grams == null ? null : it.grams / plates };
      if ((input.staples.includes(id) || (id === "spices" && input.spices)) && food) return { foodId: id, name: food.name, per100g: food.per100g, source: sourceLabel(food), fromInventory: false, staple: true, extra: false, available: null };
    }
    if (!allowBuy) return null;
    const food = FOOD_BY_ID[ids[0]];
    return food ? { foodId: food.id, name: food.name, per100g: food.per100g, source: sourceLabel(food), fromInventory: false, staple: false, extra: true, available: null } : null;
  };
}

/** Local recipe engine: templates filled from the inventory, grams fitted to the target. */
export function suggestRecipes(input: EngineInput): Recipe[] {
  const resolve = resolver(input);
  const maxExtras = input.browse ? Infinity : input.allowExtras ? input.maxExtras ?? 3 : 0;
  const out: Recipe[] = [];

  for (const t of TEMPLATES) {
    const picks: (Resolved | null)[] = [];
    let extras = 0;
    let ok = true;
    let bestSlot = -1;
    let bestOptions: Resolved[] = [];
    for (const [i, slot] of t.slots.entries()) {
      // a scalable slot needs its minimum, a fixed one at least half its amount: 20 g of chicken is not dinner
      const need = (id: string) => {
        const a = slotFor(slot, id);
        return a.max != null ? a.min ?? 0 : a.grams / 2;
      };
      let r = resolve(slot.any, false, need);
      if (r && slot.best) {
        const options = slot.any.map((id) => resolve([id], false, need)).filter((x): x is Resolved => !!x);
        if (options.length > 1) [bestSlot, bestOptions] = [i, options];
      }
      if (!r && !slot.optional && extras < maxExtras) {
        r = resolve(slot.any, true);
        if (r) extras++;
      } else if (!r && slot.optional && input.allowExtras && extras < maxExtras) {
        r = resolve(slot.any, true);
        if (r) extras++;
      }
      if (!r && !slot.optional) {
        ok = false;
        break;
      }
      picks.push(r);
    }
    if (!ok) continue;
    // at least the main ingredient must be yours: no all-shopping recipes
    if (!input.browse && !picks[0]?.fromInventory && !picks[1]?.fromInventory) continue;

    if (bestSlot < 0) out.push(build(t, picks, input));
    else {
      // rice or cauliflower rice: keep whichever lands nearer the target
      const tries = bestOptions.map((o) => build(t, picks.map((p, i) => (i === bestSlot ? o : p)), input));
      out.push(tries.reduce((a, b) => (Number(b.fit.within) - Number(a.fit.within) || a.fit.worstPct - b.fit.worstPct) > 0 ? b : a));
    }
  }
  // a recipe's spices are only known once its method is written: count the missing ones now
  const affordable = input.browse ? out : out.filter((r) => r.extras.length <= maxExtras);
  // browsing for a shop: fewest things to buy first, then nearest the target
  if (!input.browse) return rank(affordable);
  // nothing in: every recipe is a shop, so the ones that hit the target lead
  const hit = (r: Recipe) => (input.inventory.length === 0 && r.fit.within ? 0 : 1);
  return rank(affordable).sort((a, b) => hit(a) - hit(b) || a.extras.length - b.extras.length);
}

/** The spices you have: the rack, plus any jar scanned into the pantry. */
function rackOf(input: EngineInput): Set<string> | undefined {
  if (!input.spices) return undefined;
  const jars = input.inventory.filter((i) => i.foodId === "spices").map((i) => spiceIn(i.name)?.id);
  return new Set([...input.spices, ...jars.filter((x): x is string => !!x)]);
}

/** Fit one template with these picks, then write its title and method from the fitted amounts. */
function build(t: Template, picks: (Resolved | null)[], input: EngineInput): Recipe {
  const draft: DraftIngredient[] = [];
  const bySlot: (DraftIngredient | undefined)[] = [];
  t.slots.forEach((slot, i) => {
    const r = picks[i];
    if (!r) return;
    const a = slotFor(slot, r.foodId);
    const have = r.available ?? Infinity;
    const max = a.max != null ? Math.min(a.max, have) : undefined;
    draft.push((bySlot[i] = { ...r, grams: Math.min(a.grams, have), min: a.min, max, step: a.step ?? 5 }));
  });
  const recipe = finishRecipe({ id: t.id, title: "", summary: t.summary, minutes: t.minutes, steps: [], origin: "local", cuisine: t.cuisine, meal: t.meal }, draft, input);
  // title and method are written from the fitted amounts: anything fitted to 0 g reads as absent
  const on = (i: number) => (bySlot[i]?.grams ?? 0) > 0;
  const kept = (i: number) => (on(i) ? shortName(picks[i]) : "");
  const food = (i: number) => (on(i) ? picks[i]!.foodId : "");
  recipe.title = cap(t.title(kept, food));
  recipe.summary = honest(t.summary, new Set(recipe.ingredients.map((i) => i.foodId ?? "")));
  if (!recipe.summary) recipe.summary = `Ready in ${t.minutes} minutes.`;
  recipe.steps = t.steps(kept, food).filter((x): x is RecipeStep => !!x);
  const named = nameSpices(recipe, rackOf(input));
  // an optional spice you do not have: cook it without
  const slot = t.slots.findIndex((x, i) => x.optional && picks[i]?.foodId === "spices");
  if (slot >= 0 && named.spices?.some((x) => x.buy)) return build(t, picks.map((p, i) => (i === slot ? null : p)), input);
  return named;
}

export interface DraftIngredient extends Resolved {
  grams: number;
  min?: number;
  max?: number; // undefined: fixed
  step: number;
}

export function finishRecipe(
  meta: Pick<Recipe, "id" | "title" | "summary" | "minutes" | "steps" | "origin" | "cuisine" | "meal">,
  draft: DraftIngredient[],
  input: Pick<EngineInput, "target" | "tolerance">,
): Recipe {
  const fixed = draft.filter((d) => d.max == null);
  const scalable = draft.filter((d) => d.max != null);
  const base = fixed.reduce((acc, d) => addMacros(acc, macrosFor(d.per100g, d.grams)), ZERO);
  const vars: FitVar[] = scalable.map((d) => ({ per100g: d.per100g, grams: d.grams, min: Math.min(d.min ?? 0, d.max!), max: d.max!, step: d.step }));
  const grams = fitGrams(vars, base, input.target);
  scalable.forEach((d, j) => (d.grams = grams[j]));

  const ingredients: RecipeIngredient[] = draft
    .filter((d) => d.grams > 0)
    .map((d) => {
      const ing: RecipeIngredient = { foodId: d.foodId, name: d.name, grams: d.grams, fromInventory: d.fromInventory, staple: d.staple, extra: d.extra, per100g: d.per100g, nutritionSource: d.source };
      const y = d.foodId ? FOOD_BY_ID[d.foodId]?.cookedYield : undefined;
      if (y) ing.cookedGrams = cookedWeight(d.grams, y);
      return ing;
    });
  const perServing = ingredients.reduce((acc, d) => addMacros(acc, macrosFor(d.per100g, d.grams)), ZERO);
  return {
    ...meta,
    servings: 1,
    ingredients,
    perServing,
    fit: fitAgainst(perServing, input.target, input.tolerance),
    extras: ingredients.filter((d) => d.extra).map((d) => d.name),
  };
}

/** Cooked weight to the nearest 5 g, to weigh against once it is cooked. */
export const cookedWeight = (rawGrams: number, cookedYield: number) => Math.round((rawGrams * cookedYield) / 5) * 5;

/** A template's family: "rice-bowl.teriyaki" and "rice-bowl.cajun" are both rice bowls. */
export const familyOf = (id: string) => id.split(".")[0];

/**
 * On target first, then fewest things to buy, then closest fit; and within
 * each of those tiers one of each kind of dish before a second of any, so the
 * top of the list is five different dinners, not five rice bowls.
 */
export function rank(recipes: Recipe[]): Recipe[] {
  const sorted = recipes.sort((a, b) => Number(b.fit.within) - Number(a.fit.within) || a.extras.length - b.extras.length || a.fit.worstPct - b.fit.worstPct);
  const tier = (r: Recipe) => `${r.fit.within}/${r.extras.length}`;
  const seen = new Map<string, number>();
  const turn = new Map<Recipe, number>();
  for (const r of sorted) {
    const k = `${tier(r)}|${familyOf(r.id)}`;
    const n = seen.get(k) ?? 0;
    seen.set(k, n + 1);
    turn.set(r, n);
  }
  const pos = new Map(sorted.map((r, i) => [r, i]));
  return sorted.sort((a, b) => Number(b.fit.within) - Number(a.fit.within) || a.extras.length - b.extras.length || turn.get(a)! - turn.get(b)! || pos.get(a)! - pos.get(b)!);
}

/** A cuisine as a short chip label: "Thai-style" reads as "Thai". */
export function cuisineLabel(c: string | undefined): string {
  return c ? c.replace(/-style$/, "") : "Other";
}

/** The cuisines in a list of recipes, each once with its count, biggest first. */
export function cuisinesOf(recipes: Recipe[]): { cuisine: string; count: number }[] {
  const n = new Map<string, number>();
  for (const r of recipes) n.set(cuisineLabel(r.cuisine), (n.get(cuisineLabel(r.cuisine)) ?? 0) + 1);
  return [...n].map(([cuisine, count]) => ({ cuisine, count })).sort((a, b) => Number(b.cuisine === "Yours") - Number(a.cuisine === "Yours") || b.count - a.count || a.cuisine.localeCompare(b.cuisine));
}
