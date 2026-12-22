/** Choosing: one dish for now, or a week of them that share a shop. */
import { FOOD_BY_ID, type Macros } from "./foods";
import { heldOf } from "./kitchen";
import { takeOut } from "./pantry";
import { familyOf, suggestRecipes, type EngineInput } from "./recipes";
import { bought, type ShopLine } from "./shopping";
import type { InventoryItem, Recipe } from "./types";

type Meal = "breakfast" | "lunch" | "dinner";
export const mealAt = (hour: number): Meal => (hour >= 4 && hour < 11 ? "breakfast" : hour >= 11 && hour < 16 ? "lunch" : "dinner");

/** What a dish is built on, for this kitchen: chicken leads; beef and fish come up less often. */
export type Lead = "chicken" | "other" | "less";
const CHICKEN = /^chicken-/;
const LESS = /^(beef-|salmon|cod|tuna|prawns)/;
export function leadOf(r: Recipe): Lead {
  const has = (re: RegExp) => r.ingredients.some((i) => i.foodId && re.test(i.foodId));
  return has(CHICKEN) ? "chicken" : has(LESS) ? "less" : "other";
}

/**
 * The same list, led by chicken: two chicken dishes, then one of something
 * else, with beef and fish after the rest. Only dishes needing the same size
 * of shop trade places, so what you can cook now stays on top; `tier` sets
 * other groups to keep apart.
 */
export function chickenLed(recipes: Recipe[], tier: (r: Recipe) => string = (r) => String(r.extras.length)): Recipe[] {
  const out: Recipe[] = [];
  for (let from = 0; from < recipes.length; ) {
    let to = from;
    while (to < recipes.length && tier(recipes[to]) === tier(recipes[from])) to++;
    const run = recipes.slice(from, to);
    const chicken = run.filter((r) => leadOf(r) === "chicken");
    const rest = [...run.filter((r) => leadOf(r) === "other"), ...run.filter((r) => leadOf(r) === "less")];
    while (chicken.length || rest.length) out.push(...chicken.splice(0, 2), ...rest.splice(0, 1));
    from = to;
  }
  return out;
}

/** A nudge smaller than one food that will not keep (3), so spoiling mince still beats fresh chicken. */
const LEAN: Record<Lead, number> = { chicken: 0, other: 1.5, less: 2.5 };

/** Recipes in the order to offer them now: the right meal, on target, using up what will not wait. */
export function pickMeals(recipes: Recipe[], ctx: { hour: number; soon: string[]; recent: string[] }): Recipe[] {
  const meal = mealAt(ctx.hour);
  const score = (r: Recipe) =>
    (r.meal && !r.meal.includes(meal) ? 100 : 0) +
    (ctx.recent.includes(r.id) ? 50 : ctx.recent.some((id) => familyOf(id) === familyOf(r.id)) ? 6 : 0) +
    (r.fit.within ? 0 : 12 + r.fit.worstPct / 10) +
    r.extras.length * 4 +
    LEAN[leadOf(r)] -
    ctx.soon.filter((id) => r.ingredients.some((i) => i.foodId === id)).length * 3;
  return recipes.map((r, i) => ({ r, s: score(r), i })).sort((a, b) => a.s - b.s || a.i - b.i).map((x) => x.r);
}

/** Protein is the number people cook for here: short of it by more than your tolerance, a dish is not offered. */
export const enoughProtein = (r: Recipe, tolerance: number) => r.fit.deltas.protein >= -tolerance - 1e-9 || r.perServing.protein >= PLATEFUL;
/** Grams of protein that are plenty for one plate, however much the day still has to go. */
const PLATEFUL = 60;
export const proteinFloor = (target: Macros, tolerance: number) => Math.min(PLATEFUL, Math.round(target.protein * (1 - tolerance / 100)));

/**
 * What Today offers: right for the hour and with enough protein, from your
 * own food first, then from the library with a shop.
 */
export function offer(own: Recipe[], library: Recipe[], ctx: { hour: number; soon: string[]; recent: string[]; tolerance: number }): Recipe[] {
  const meal = mealAt(ctx.hour);
  const good = (r: Recipe) => (!r.meal || r.meal.includes(meal)) && enoughProtein(r, ctx.tolerance);
  const mine = pickMeals(own.filter(good), ctx);
  const have = new Set(mine.map((r) => r.id));
  const all = [...mine, ...pickMeals(library.filter((r) => good(r) && !have.has(r.id)), ctx)];
  if (all.length) return all;
  // nothing reaches it: the most protein there is, for this time of day
  return [...own, ...library].filter((r) => !r.meal || r.meal.includes(meal)).sort((a, b) => b.perServing.protein - a.perServing.protein).slice(0, 12);
}

/** Every dinner to choose a week from: yours first, then on target, then the shortest shop. */
export function dinnersFor(engine: Omit<EngineInput, "allowExtras" | "browse">, yours: Recipe[]): Recipe[] {
  const dinner = (r: Recipe) => !r.meal || r.meal.includes("dinner");
  const library = suggestRecipes({ ...engine, allowExtras: true, browse: true }).filter((r) => dinner(r) && enoughProtein(r, engine.tolerance));
  library.sort((a, b) => Number(b.fit.within) - Number(a.fit.within) || a.extras.length - b.extras.length);
  return [...yours.filter(dinner), ...chickenLed(library, (r) => `${r.fit.within}/${r.extras.length}`)];
}

export interface PlanInput extends Omit<EngineInput, "allowExtras" | "browse" | "servings"> {
  days: number;
  servings: number; // of each dish
  /** Dishes to hold in place, with null where a new one is wanted. */
  keep?: (Recipe | null)[];
  /** Recipe ids not to offer: just swapped out, or cooked lately. */
  not?: string[];
}

export interface Plan {
  meals: Recipe[];
  buy: ShopLine[];
}

const mainOf = (r: Recipe) => r.ingredients.find((i) => i.foodId && FOOD_BY_ID[i.foodId]?.role === "protein")?.foodId ?? "";

/** What this dish needs beyond what is in, as shopping lines. */
function missing(r: Recipe, servings: number, inventory: InventoryItem[]): ShopLine[] {
  const lines: ShopLine[] = [];
  for (const i of r.ingredients) {
    if (!i.foodId || i.foodId === "spices" || i.staple) continue;
    const held = inventory.filter((x) => x.foodId === i.foodId);
    if (held.some((x) => x.grams == null)) continue;
    const short = i.grams * servings - held.reduce((a, x) => a + (x.grams ?? 0), 0);
    if (short > 0.5) lines.push({ foodId: i.foodId, name: i.name, grams: short, recipe: r.title });
  }
  for (const x of r.spices ?? []) if (x.buy) lines.push({ foodId: "spices", spice: x.id, name: x.name, grams: 0, recipe: r.title });
  return lines;
}

/** The shop for all of them together: each dish pays for what the pantry and the dishes before it leave short. */
function toBuy(meals: Recipe[], input: PlanInput): ShopLine[] {
  const lines: ShopLine[] = [];
  const need = new Map<string, number>();
  for (const r of meals)
    for (const i of r.ingredients) {
      if (!i.foodId || i.foodId === "spices" || input.staples.includes(i.foodId)) continue;
      const have = heldOf(input.inventory, i.foodId);
      const before = need.get(i.foodId) ?? 0;
      const after = before + i.grams * input.servings;
      need.set(i.foodId, after);
      const grams = Math.max(0, after - have) - Math.max(0, before - have);
      if (grams > 0.5) lines.push({ foodId: i.foodId, name: i.name, grams, recipe: r.title });
    }
  return lines;
}

/**
 * Pick dinners one at a time. Each pick "buys" whole packs and cooks from
 * them, so the next one sees what is left over and leans towards using it:
 * that is what keeps the shop short and the half-used packs few.
 */
export function planMeals(input: PlanInput): Plan {
  let inventory = input.inventory.map((i) => ({ ...i }));
  let spices = input.spices;
  const meals: Recipe[] = [];
  const buy: ShopLine[] = [];
  const kept = (input.keep ?? []).filter((r): r is Recipe => !!r);

  const cook = (r: Recipe) => {
    const lines = missing(r, input.servings, inventory);
    buy.push(...lines.filter((l) => l.spice));
    const got = bought(lines.map((l) => ({ id: "", name: l.name, done: true, foodId: l.foodId ?? undefined, spice: l.spice, grams: l.grams })));
    inventory = takeOut([...inventory, ...got.items], r, input.servings);
    if (spices) spices = [...spices, ...got.spices];
    meals.push(r);
  };

  for (let day = 0; day < input.days; day++) {
    const fixed = input.keep?.[day];
    if (fixed) {
      cook(fixed);
      continue;
    }
    const others = [...meals, ...kept.filter((r) => !meals.includes(r))];
    const count = (same: (r: Recipe) => boolean) => others.filter(same).length;
    const options = suggestRecipes({ ...input, inventory, spices, servings: input.servings, allowExtras: true, browse: true })
      .filter((r) => (!r.meal || r.meal.includes("dinner")) && !input.not?.includes(r.id) && !others.some((o) => o.id === r.id));
    let best: Recipe | null = null;
    let low = Infinity;
    for (const [rankAt, r] of options.entries()) {
      const score =
        (r.fit.within ? 0 : 20 + r.fit.worstPct / 10) +
        (enoughProtein(r, input.tolerance) ? 0 : 100) +
        missing(r, input.servings, inventory).length * 2 +
        count((o) => familyOf(o.id) === familyOf(r.id)) * 12 +
        count((o) => o.cuisine === r.cuisine) * 2.5 +
        count((o) => mainOf(o) === mainOf(r)) * 0.9 +
        LEAN[leadOf(r)] +
        rankAt / 1000;
      if (score < low) [low, best] = [score, r];
    }
    if (!best) break;
    cook(best);
  }
  return { meals, buy: [...toBuy(meals, input), ...buy] };
}

const dayAfter = (day: string) => new Date(Date.parse(`${day}T00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** Planned meals still to cook. One you skipped moves to today, and pushes the others along if it must. */
export function aheadOf<T extends { day: string; done?: boolean }>(meals: T[], today: string): T[] {
  let free = today;
  return meals
    .filter((m) => !m.done)
    .map((m) => {
      const day = m.day > free ? m.day : free;
      free = dayAfter(day);
      return { ...m, day };
    });
}
