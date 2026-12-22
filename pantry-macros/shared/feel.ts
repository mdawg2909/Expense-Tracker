/** What you feel like eating: a goal that resizes the plates for now, and tastes that narrow any list. */
import { SHARE } from "./budget";
import type { Macros } from "./foods";
import type { Recipe } from "./types";

export type GoalId = "protein" | "lighter" | "carbs" | "low-carb";
export type TagId = "spicy" | "cheesy" | "creamy" | "ready" | "chicken" | "beef" | "fish" | "meat-free" | "potatoes" | "rice" | "pasta";

export interface Feel {
  goal: GoalId | null;
  tags: TagId[];
}
export const NO_FEEL: Feel = { goal: null, tags: [] };

/** Every recipe is sized to your target, so these size it again; hiding rows alone would change nothing. */
export const GOALS: { id: GoalId; label: string }[] = [
  { id: "protein", label: "High protein" },
  { id: "lighter", label: "Lighter" },
  { id: "carbs", label: "More carbs" },
  { id: "low-carb", label: "Lower carb" },
];

/** Your own plate, leaning one way. It adds up at 4, 4 and 9, protein never drops, and it keeps to the limits targets have. */
export function goalTarget(t: Macros, goal: GoalId | null): Macros {
  if (!goal || t.kcal <= 0) return t;
  const own = (t.protein * 4) / t.kcal;
  const most = Math.max(own, SHARE.protein[1]);
  // a clear step up from yours, as far as real dishes go
  const share = goal === "protein" ? Math.max(own, Math.min(most, Math.max(own + 0.06, Math.min(0.36, own * 1.5)))) : own;
  // a lighter plate keeps its protein, so calories stop falling where that would be too much of it
  const kcal = goal === "lighter" ? Math.max(t.kcal * 0.8, (t.protein * 4) / most) : t.kcal;
  const protein = goal === "protein" ? (kcal * share) / 4 : t.protein;
  const rest = kcal - protein * 4;
  const was = t.carbs * 4 + t.fat * 9;
  const fatShare = was > 0 ? (t.fat * 9) / was : 0.45;
  const want = goal === "carbs" ? kcal * SHARE.fat[0] : goal === "low-carb" ? rest - Math.min(kcal * 0.27, t.carbs * 4 * 0.75) : rest * fatShare;
  const fat = Math.max(kcal * SHARE.fat[0], Math.min(kcal * SHARE.fat[1], rest - kcal * SHARE.carbs[0], want));
  return { kcal, protein, carbs: (rest - fat) / 4, fat: fat / 9 };
}

/** The goals with room to move from this target. One that would barely change the plate is not a choice. */
export const goalsFor = (t: Macros) =>
  GOALS.filter(({ id }) => {
    const x = goalTarget(t, id);
    switch (id) {
      case "protein": return x.protein >= t.protein * 1.06;
      case "lighter": return x.kcal <= t.kcal * 0.92;
      case "carbs": return x.carbs >= t.carbs * 1.08;
      case "low-carb": return x.carbs <= t.carbs * 0.88;
    }
  });

const has = (r: Recipe, re: RegExp) => r.ingredients.some((i) => i.foodId != null && re.test(i.foodId));

/** Tags of one kind widen each other (rice or pasta); different kinds narrow (rice, and spicy). */
const TAGS: { id: TagId; label: string; kind: string; is: (r: Recipe) => boolean }[] = [
  { id: "ready", label: "Nothing to buy", kind: "ready", is: (r) => r.extras.length === 0 },
  { id: "spicy", label: "Spicy", kind: "spicy", is: (r) => has(r, /^curry-paste$/) || (r.spices ?? []).some((s) => /^(chilli|cayenne)/.test(s.id) && s.tsp >= 0.2) },
  { id: "cheesy", label: "Cheesy", kind: "cheesy", is: (r) => has(r, /^(cheddar|feta|mozzarella|parmesan)$/) },
  { id: "creamy", label: "Creamy", kind: "creamy", is: (r) => has(r, /^(cream-cheese|coconut-milk|greek-yogurt)/) },
  { id: "chicken", label: "Chicken", kind: "main", is: (r) => has(r, /^chicken-/) },
  { id: "beef", label: "Beef", kind: "main", is: (r) => has(r, /^beef-/) },
  { id: "fish", label: "Fish", kind: "main", is: (r) => has(r, /^(salmon|cod|tuna|prawns)/) },
  { id: "meat-free", label: "Meat-free", kind: "main", is: (r) => !has(r, /^(chicken-|beef-|turkey-|ham$|salmon|cod|tuna|prawns)/) },
  { id: "potatoes", label: "Potatoes", kind: "side", is: (r) => has(r, /^(potatoes|sweet-potato)$/) },
  { id: "rice", label: "Rice", kind: "side", is: (r) => has(r, /^basmati-rice$/) },
  { id: "pasta", label: "Pasta", kind: "side", is: (r) => has(r, /^(pasta|wholewheat-pasta)$/) },
];

function meets(r: Recipe, goal: GoalId | null, tolerance: number): boolean {
  const d = r.fit.deltas;
  switch (goal) {
    case "protein": return d.protein >= -tolerance;
    case "lighter": return d.kcal <= tolerance;
    case "carbs": return d.carbs >= -tolerance;
    case "low-carb": return d.carbs <= tolerance;
    default: return true;
  }
}

/** The recipes that suit. They must already be sized to `goalTarget`. */
export function felt(recipes: Recipe[], feel: Feel, tolerance: number): Recipe[] {
  const on = TAGS.filter((t) => feel.tags.includes(t.id));
  const kinds = [...new Set(on.map((t) => t.kind))];
  return recipes.filter((r) => meets(r, feel.goal, tolerance) && kinds.every((k) => on.some((t) => t.kind === k && t.is(r))));
}

/** The tastes worth offering for this list: ones that would change it, and any already on. */
export function tagsFor(recipes: Recipe[], feel: Feel, tolerance: number): { id: TagId; label: string }[] {
  return TAGS.filter((t) => {
    if (feel.tags.includes(t.id)) return true;
    const others = feel.tags.filter((id) => TAGS.find((x) => x.id === id)!.kind !== t.kind);
    const base = felt(recipes, { ...feel, tags: others }, tolerance);
    const n = base.filter(t.is).length;
    return n > 0 && n < base.length;
  });
}

export const toggleTag = (feel: Feel, id: TagId): Feel => ({ ...feel, tags: feel.tags.includes(id) ? feel.tags.filter((t) => t !== id) : [...feel.tags, id] });
