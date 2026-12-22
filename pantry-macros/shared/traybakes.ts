/** Traybakes for cooking once and eating for days: the ones you can walk away from first. */
import { enoughProtein } from "./plan";
import { familyOf, suggestRecipes, type EngineInput } from "./recipes";
import type { Recipe } from "./types";

/** Everything goes on the tray together and one timer runs. */
export const isSetForget = (r: { id: string }) => familyOf(r.id) === "set-forget";
export const isTraybake = (r: { id: string }) => isSetForget(r) || familyOf(r.id) === "traybake";

export interface Traybakes {
  forget: Recipe[];
  later: Recipe[]; // potatoes first, then back to the oven to add the chicken
}

/** On target first, then the shortest shop, then the closest fit. */
export function traybakes(engine: Omit<EngineInput, "allowExtras" | "browse">): Traybakes {
  const all = suggestRecipes({ ...engine, allowExtras: true, browse: true })
    .filter((r) => isTraybake(r) && enoughProtein(r, engine.tolerance))
    .sort((a, b) => Number(b.fit.within) - Number(a.fit.within) || a.extras.length - b.extras.length || a.fit.worstPct - b.fit.worstPct);
  return { forget: all.filter(isSetForget), later: all.filter((r) => !isSetForget(r)) };
}

/** Tonight, and the two days cooked chicken keeps in the fridge. A recipe goes up to 8. */
export const batchServings = (people: number) => Math.min(8, Math.max(1, people) * 3);
