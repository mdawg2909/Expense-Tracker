/** Dinner on the table in 20 minutes, in the order it helps to see it. */
import { enoughProtein, leadOf, mealAt } from "./plan";
import { suggestRecipes, type EngineInput } from "./recipes";
import type { Recipe } from "./types";

export const QUICK = 20;

/** Overnight oats take five minutes tonight and are breakfast tomorrow: quick to make, not a quick meal. */
export const isQuick = (r: Recipe) => r.minutes <= QUICK && !/overnight|bircher|\bmarinate for\b|\d+ hours?/i.test(`${r.title} ${r.steps.map((s) => s.text).join(" ")}`);

export interface Quick {
  ready: Recipe[]; // everything is in
  fifteen: Recipe[]; // needs a shop, done in 15 minutes
  twenty: Recipe[];
}

/** `yours` are your own recipes. What you can cook now first; within each, the right meal for the hour, on target, the shortest shop, chicken before beef and fish, the shortest cook. */
export function quickMeals(engine: Omit<EngineInput, "allowExtras" | "browse">, hour: number, yours: Recipe[] = []): Quick {
  const meal = mealAt(hour);
  const score = (r: Recipe) => (!r.meal || r.meal.includes(meal) ? 0 : 1000) + (r.fit.within ? 0 : 100 + Math.min(99, r.fit.worstPct)) + r.extras.length * 10 + { chicken: 0, other: 3, less: 6 }[leadOf(r)] + r.minutes / 10;
  const best = (rs: Recipe[]) => rs.filter((r) => isQuick(r) && (r.origin === "mine" || enoughProtein(r, engine.tolerance))).sort((a, b) => score(a) - score(b));
  // from your own food alone: the full library adds nice-to-haves, such as a lime, that would hide a dish you can cook
  const ready = best([...yours, ...suggestRecipes({ ...engine, allowExtras: false })]).filter((r) => r.extras.length === 0);
  const have = new Set(ready.map((r) => r.id));
  const shop = best([...yours, ...suggestRecipes({ ...engine, allowExtras: true, browse: true })]).filter((r) => r.extras.length > 0 && !have.has(r.id));
  return { ready, fifteen: shop.filter((r) => r.minutes <= 15), twenty: shop.filter((r) => r.minutes > 15) };
}
