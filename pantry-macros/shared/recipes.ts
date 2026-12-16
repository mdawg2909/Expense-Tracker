import { FOOD_BY_ID, macrosFor, addMacros, sourceLabel, type Macros, ZERO } from "./foods";
import { fitGrams, type FitVar } from "./fit";
import { fitAgainst } from "./macros";
import type { InventoryItem, Recipe, RecipeIngredient, RecipeStep } from "./types";

/** One slot in a recipe: the first of `any` that is on hand fills it. */
interface Slot {
  any: string[];
  grams: number;
  min?: number;
  max?: number; // present means the fitter may change it
  optional?: boolean; // drop it rather than buy it
  step?: number;
}

interface Template {
  id: string;
  title: (pick: (i: number) => string) => string;
  summary: string;
  minutes: number;
  slots: Slot[];
  /** Written from the fitted recipe: name(i) is "" for a slot that dropped out or was fitted to 0 g. */
  steps: (name: (i: number) => string) => (RecipeStep | false)[];
}

const PROTEIN_POULTRY = ["chicken-breast", "chicken-thigh", "turkey-mince"];
const MINCE = ["beef-mince-5", "turkey-mince"];
const RICE = ["basmati-rice", "quinoa", "couscous"];
const PASTA = ["wholewheat-pasta", "pasta"];
const OIL = ["olive-oil", "butter"];
const lc = (s: string) => s;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "a", "a and b", "a, b and c", skipping blanks. */
const join = (xs: (string | false)[]) => {
  const a = xs.filter((x): x is string => !!x);
  return a.length <= 1 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`;
};
const inOil = (oil: string) => (oil ? "in the oil" : "in a non-stick pan");
const grated = (cheese: string) => `${/feta/.test(cheese) ? "crumbled" : "grated"} ${cheese}`;

/** Kitchen names for titles and steps: "beef mince", not "Lean beef mince 5%". */
const SHORT: Record<string, string> = {
  "beef-mince-5": "beef mince", "turkey-mince": "turkey mince", "chicken-breast": "chicken", "chicken-thigh": "chicken thigh", "tuna-water": "tuna",
  "sweet-potato": "sweet potato", potatoes: "potato", "basmati-rice": "rice", "wholewheat-pasta": "wholewheat pasta", "greek-yogurt-0": "Greek yoghurt",
  "milk-semi": "milk", "red-onion": "onion", "chopped-tomatoes": "tomatoes", "kidney-beans": "kidney beans", peas: "peas", cheddar: "cheddar",
  "olive-oil": "oil", bananas: "banana", apples: "apple", salmon: "salmon", cod: "cod", oats: "oats", spinach: "spinach", broccoli: "broccoli",
  "red-pepper": "red pepper", courgette: "courgette", chickpeas: "chickpea", lentils: "lentil", prawns: "prawn", "cottage-cheese": "cottage cheese",
};
const shortName = (r: { foodId: string; name: string } | null) => (r ? SHORT[r.foodId] ?? r.name.toLowerCase() : "");

export const TEMPLATES: Template[] = [
  {
    id: "garlic-chicken-rice",
    title: (n) => `${n(4) ? "garlic " : "seared "}${n(0)}, ${n(1)} and ${n(2)}`,
    summary: "Pan-fried and sliced over rice, greens steamed in the same pan.",
    minutes: 25,
    slots: [
      { any: PROTEIN_POULTRY, grams: 200, min: 100, max: 350 },
      { any: RICE, grams: 80, min: 30, max: 150 },
      { any: ["broccoli", "peas", "spinach", "courgette"], grams: 120 },
      { any: OIL, grams: 10, min: 0, max: 30, step: 1 },
      { any: ["garlic"], grams: 6, optional: true },
      { any: ["spices"], grams: 2 },
      { any: ["salt"], grams: 1 },
    ],
    steps: (n) => [
      { text: `Rinse the ${lc(n(1))} and simmer in twice its volume of salted water.`, minutes: 12 },
      { text: `Season the ${lc(n(0))} with the spices and salt. Fry ${inOil(n(3))} over medium-high heat, turning once.`, minutes: 12 },
      { text: `Add the ${join([n(2), n(4) && "the garlic"])} with a splash of water. Cover and steam.`, minutes: 4 },
      { text: `Rest the meat, slice it, and serve everything over the ${n(1)}.` },
    ],
  },
  {
    id: "beef-chilli",
    title: (n) => `${n(0).replace(" mince", "")} chilli with ${n(4)}`,
    summary: "A quick one-pan chilli. Keeps for three days in the fridge.",
    minutes: 35,
    slots: [
      { any: MINCE, grams: 150, min: 80, max: 300 },
      { any: ["kidney-beans", "chickpeas"], grams: 100, min: 0, max: 200 },
      { any: ["chopped-tomatoes"], grams: 200 },
      { any: ["red-onion"], grams: 75 },
      { any: RICE, grams: 70, min: 30, max: 150 },
      { any: OIL, grams: 8, min: 0, max: 25, step: 1 },
      { any: ["red-pepper"], grams: 80, optional: true },
      { any: ["spices"], grams: 4 },
      { any: ["salt"], grams: 1 },
    ],
    steps: (n) => [
      { text: `Soften the chopped ${join([n(3), n(6)])} ${inOil(n(5))}.`, minutes: 5 },
      { text: `Add the ${lc(n(0))} and brown it, breaking it up. Stir in the spices for a minute.`, minutes: 6 },
      { text: `Add the ${join([n(2), n(1) && `drained ${n(1)}`])}. Simmer, stirring now and then.`, minutes: 20 },
      { text: `Meanwhile cook the ${lc(n(4))} in salted water.`, minutes: 12 },
      { text: `Season to taste and serve the chilli over the ${n(4)}.` },
    ],
  },
  {
    id: "beef-tomato-pasta",
    title: (n) => `${n(0).replace(" mince", "")} ragù with ${n(1)}`,
    summary: "A weeknight ragù with spinach wilted in and cheese on top.",
    minutes: 30,
    slots: [
      { any: MINCE, grams: 150, min: 80, max: 300 },
      { any: PASTA, grams: 80, min: 30, max: 150 },
      { any: ["chopped-tomatoes"], grams: 200 },
      { any: ["red-onion"], grams: 60 },
      { any: ["spinach"], grams: 40, optional: true },
      { any: ["cheddar", "feta"], grams: 15, min: 0, max: 40 },
      { any: OIL, grams: 5, min: 0, max: 20, step: 1 },
      { any: ["spices"], grams: 2 },
      { any: ["salt"], grams: 1 },
    ],
    steps: (n) => [
      { text: `Soften the diced ${lc(n(3))} ${inOil(n(6))}, then brown the ${lc(n(0))}.`, minutes: 8 },
      { text: `Add the ${lc(n(2))} and herbs and simmer.`, minutes: 15 },
      { text: `Boil the ${lc(n(1))} in salted water until just tender.`, minutes: 11 },
      { text: `${n(4) ? `Stir the ${n(4)} into the sauce until it wilts, then toss` : "Toss the sauce"} with the pasta${n(5) ? ` and scatter the ${grated(n(5))} over` : ""}.` },
    ],
  },
  {
    id: "tuna-pasta-bake",
    title: (n) => `Tuna and ${lc(n(4))} pasta bake`,
    summary: "Tomato, tuna and greens under a cheese crust.",
    minutes: 35,
    slots: [
      { any: ["tuna-water"], grams: 145, min: 80, max: 290 },
      { any: PASTA, grams: 80, min: 30, max: 150 },
      { any: ["chopped-tomatoes"], grams: 150 },
      { any: ["cheddar", "feta"], grams: 30, min: 0, max: 60 },
      { any: ["spinach", "broccoli", "peas"], grams: 60 },
      { any: ["red-onion"], grams: 50, optional: true },
      { any: OIL, grams: 5, min: 0, max: 20, step: 1 },
      { any: ["salt"], grams: 1 },
    ],
    steps: (n) => [
      { text: "Heat the oven to 200°C (180°C fan)." },
      { text: `Boil the ${lc(n(1))} for 2 minutes less than the packet says.`, minutes: 9 },
      { text: `Mix the drained pasta with ${join([`the ${n(2)}`, n(4), n(5) && `diced ${n(5)}`, n(6) && "the oil", `flaked ${n(0)}`])}.` },
      { text: `Tip into a dish${n(3) ? `, scatter the ${grated(n(3))} over` : ""} and bake until bubbling.`, minutes: 18 },
    ],
  },
  {
    id: "chicken-traybake",
    title: (n) => `${n(0)} and ${n(1)} traybake`,
    summary: "One tray, smoked paprika, almost no washing up.",
    minutes: 40,
    slots: [
      { any: PROTEIN_POULTRY, grams: 200, min: 100, max: 350 },
      { any: ["sweet-potato", "potatoes"], grams: 250, min: 100, max: 450 },
      { any: ["red-onion"], grams: 75 },
      { any: ["broccoli", "red-pepper", "courgette"], grams: 100 },
      { any: OIL, grams: 12, min: 0, max: 30, step: 1 },
      { any: ["spices"], grams: 3 },
      { any: ["salt"], grams: 1 },
    ],
    steps: (n) => [
      { text: "Heat the oven to 220°C (200°C fan)." },
      { text: `Cut the ${lc(n(1))} into wedges and the ${n(2)} into eighths. Toss with ${n(4) ? "half the oil" : "a splash of water"} and the spices and roast.`, minutes: 15 },
      { text: `Add the ${lc(n(0))} and ${lc(n(3))}${n(4) ? ", drizzle with the rest of the oil" : ""} and roast until the ${n(0)} is cooked through.`, minutes: 20 },
      { text: "Rest for 3 minutes before serving.", minutes: 3 },
    ],
  },
  {
    id: "egg-fried-rice",
    title: (n) => `${n(2) ? `${n(2)} and pea` : "pea"} egg-fried ${n(0)}`,
    summary: "Best with yesterday's rice; fresh rice works if you spread it out to steam dry.",
    minutes: 20,
    slots: [
      { any: RICE, grams: 75, min: 30, max: 150 },
      { any: ["eggs"], grams: 100, min: 50, max: 150, step: 50 },
      { any: ["chicken-breast", "tuna-water", "prawns", "chicken-thigh"], grams: 120, min: 0, max: 250 },
      { any: ["peas"], grams: 80 },
      { any: ["red-onion"], grams: 40 },
      { any: ["soy-sauce"], grams: 15, optional: true },
      { any: OIL, grams: 10, min: 0, max: 25, step: 1 },
    ],
    steps: (n) => [
      { text: `Cook the ${lc(n(0))} and spread it on a plate to cool.`, minutes: 12 },
      { text: `Fry the ${join([n(2) && `diced ${n(2)}`, n(4)])} ${inOil(n(6))} over high heat.`, minutes: 6 },
      { text: `Add the ${n(0)} and ${n(3)} and fry, pressing them against the pan.`, minutes: 4 },
      { text: `Push to one side, scramble the eggs in the gap, then stir together${n(5) ? " with the soy sauce" : ""}.` },
    ],
  },
  {
    id: "overnight-oats",
    title: (n) => `${n(1).includes("yoghurt") ? "protein " : ""}overnight oats${n(3) ? ` with ${n(3)}` : ""}`,
    summary: "Made the night before, eaten cold from the jar.",
    minutes: 5,
    slots: [
      { any: ["oats"], grams: 80, min: 40, max: 130 },
      { any: ["greek-yogurt-0", "cottage-cheese"], grams: 200, min: 100, max: 400 },
      { any: ["milk-semi"], grams: 150, min: 0, max: 300 },
      { any: ["bananas", "blueberries", "apples"], grams: 100, min: 0, max: 150 },
      { any: ["peanut-butter"], grams: 15, min: 0, max: 35, optional: true },
      { any: ["honey"], grams: 10, min: 0, max: 20, optional: true },
    ],
    steps: (n) => [
      { text: `Stir the ${join([n(0), n(1), n(2)])} together in a jar.` },
      { text: "Cover and chill overnight, or for at least 4 hours." },
      !!(n(3) || n(4) || n(5)) && { text: `Top with ${join([n(3) && `${/berr/.test(n(3)) ? "the" : "the sliced"} ${n(3)}`, n(4) && "the peanut butter", n(5) && "a drizzle of honey"])}.` },
    ],
  },
  {
    id: "chicken-spinach-pasta",
    title: (n) => `${n(0)}, spinach and tomato ${n(1)}`,
    summary: "Seared chicken folded through a fast tomato sauce.",
    minutes: 25,
    slots: [
      { any: PROTEIN_POULTRY, grams: 180, min: 100, max: 320 },
      { any: PASTA, grams: 80, min: 30, max: 150 },
      { any: ["chopped-tomatoes"], grams: 150 },
      { any: ["spinach"], grams: 60 },
      { any: ["cheddar", "feta"], grams: 20, min: 0, max: 50 },
      { any: OIL, grams: 8, min: 0, max: 25, step: 1 },
      { any: ["garlic"], grams: 6, optional: true },
      { any: ["salt"], grams: 1 },
    ],
    steps: (n) => [
      { text: `Boil the ${lc(n(1))} in salted water.`, minutes: 11 },
      { text: `Slice the ${lc(n(0))} and fry ${inOil(n(5))} until golden.`, minutes: 8 },
      { text: `Add the ${join([n(6) && "garlic", n(2)])} and simmer.`, minutes: 5 },
      { text: `Stir in the ${n(3)} and drained pasta${n(4) ? `, and finish with the ${grated(n(4))}` : ""}.` },
    ],
  },
  {
    id: "mince-sweet-potato-hash",
    title: (n) => `${n(1)} hash with ${n(0)}`,
    summary: "Crisp cubes of potato with browned mince and peas, eggs on top.",
    minutes: 30,
    slots: [
      { any: MINCE, grams: 150, min: 80, max: 300 },
      { any: ["sweet-potato", "potatoes"], grams: 250, min: 100, max: 450 },
      { any: ["peas", "spinach"], grams: 80 },
      { any: ["red-onion"], grams: 60 },
      { any: ["eggs"], grams: 50, min: 0, max: 100, step: 50 },
      { any: OIL, grams: 10, min: 0, max: 25, step: 1 },
      { any: ["spices"], grams: 3 },
      { any: ["salt"], grams: 1 },
    ],
    steps: (n) => [
      { text: `Dice the ${lc(n(1))} small and fry ${inOil(n(5))}, covered, stirring now and then.`, minutes: 12 },
      { text: `Push aside and brown the ${lc(n(0))} with the onion and spices.`, minutes: 8 },
      { text: `Stir in the ${lc(n(2))} and heat through.`, minutes: 3 },
      !!n(4) && { text: "Make a dip for each egg, crack them in, cover and cook until set.", minutes: 4 },
    ],
  },
  {
    id: "salmon-rice-greens",
    title: (n) => `roast ${n(0)} with ${n(1)} and ${n(2)}`,
    summary: "Salmon roasted on the greens, a squeeze of lemon to finish.",
    minutes: 25,
    slots: [
      { any: ["salmon", "cod"], grams: 150, min: 100, max: 300 },
      { any: RICE, grams: 75, min: 30, max: 150 },
      { any: ["broccoli", "spinach", "peas"], grams: 120 },
      { any: OIL, grams: 5, min: 0, max: 20, step: 1 },
      { any: ["lemon"], grams: 30, optional: true },
      { any: ["salt"], grams: 1 },
    ],
    steps: (n) => [
      { text: "Heat the oven to 200°C (180°C fan)." },
      { text: `Cook the ${lc(n(1))}.`, minutes: 12 },
      { text: `Roast the ${lc(n(0))} on the ${lc(n(2))} with ${n(3) ? "the oil and salt" : "the salt"}.`, minutes: 12 },
      { text: n(4) ? "Squeeze the lemon over and serve." : "Serve straight away." },
    ],
  },
  {
    id: "chickpea-curry",
    title: (n) => `${n(0)} and ${n(2)} curry${n(4) ? ` with ${n(4)}` : ""}`,
    summary: "Spiced tomato curry, yoghurt stirred through off the heat.",
    minutes: 30,
    slots: [
      { any: ["chickpeas", "lentils", "kidney-beans"], grams: 150, min: 60, max: 300 },
      { any: ["chopped-tomatoes"], grams: 200 },
      { any: ["spinach", "peas", "broccoli"], grams: 80 },
      { any: ["greek-yogurt-0"], grams: 100, min: 0, max: 250 },
      { any: RICE, grams: 60, min: 0, max: 130 },
      { any: ["red-onion"], grams: 60 },
      { any: OIL, grams: 10, min: 0, max: 25, step: 1 },
      { any: ["spices"], grams: 5 },
    ],
    steps: (n) => [
      !!n(4) && { text: `Cook the ${lc(n(4))}.`, minutes: 12 },
      { text: `Soften the ${n(5)} ${inOil(n(6))}, then fry the spices for a minute.`, minutes: 6 },
      { text: `Add the ${lc(n(1))} and ${lc(n(0))} and simmer.`, minutes: 12 },
      { text: `Stir in the ${lc(n(2))}${n(3) ? ", take off the heat and fold the yoghurt through" : " and heat through"}.` },
    ],
  },
];

export interface EngineInput {
  inventory: InventoryItem[];
  staples: string[]; // food ids always available
  target: Macros; // per serving
  tolerance: number;
  allowExtras: boolean;
  maxExtras?: number;
}

type Resolved = { foodId: string; name: string; per100g: Macros; source: string; fromInventory: boolean; staple: boolean; extra: boolean; available: number | null };

function resolver(input: EngineInput) {
  const inv = new Map<string, InventoryItem>();
  for (const it of input.inventory) if (it.foodId) inv.set(it.foodId, it);
  return (ids: string[], allowBuy: boolean): Resolved | null => {
    for (const id of ids) {
      const it = inv.get(id);
      const food = FOOD_BY_ID[id];
      if (it && food) return { foodId: id, name: food.name, per100g: it.per100g ?? food.per100g, source: it.nutritionSource ?? sourceLabel(food), fromInventory: true, staple: false, extra: false, available: it.grams };
      if (input.staples.includes(id) && food) return { foodId: id, name: food.name, per100g: food.per100g, source: sourceLabel(food), fromInventory: false, staple: true, extra: false, available: null };
    }
    if (!allowBuy) return null;
    const food = FOOD_BY_ID[ids[0]];
    return food ? { foodId: food.id, name: food.name, per100g: food.per100g, source: sourceLabel(food), fromInventory: false, staple: false, extra: true, available: null } : null;
  };
}

/** Local recipe engine: templates filled from the inventory, grams fitted to the target. */
export function suggestRecipes(input: EngineInput): Recipe[] {
  const resolve = resolver(input);
  const maxExtras = input.allowExtras ? input.maxExtras ?? 3 : 0;
  const out: Recipe[] = [];

  for (const t of TEMPLATES) {
    const picks: (Resolved | null)[] = [];
    let extras = 0;
    let ok = true;
    for (const slot of t.slots) {
      let r = resolve(slot.any, false);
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
    if (!picks[0]?.fromInventory && !picks[1]?.fromInventory) continue;

    const draft: DraftIngredient[] = [];
    const bySlot: (DraftIngredient | undefined)[] = [];
    t.slots.forEach((slot, i) => {
      const r = picks[i];
      if (!r) return;
      const cap = r.available ?? Infinity;
      const max = slot.max != null ? Math.min(slot.max, cap) : undefined;
      draft.push((bySlot[i] = { ...r, grams: Math.min(slot.grams, cap), min: slot.min, max, step: slot.step ?? 5 }));
    });
    const recipe = finishRecipe({ id: t.id, title: "", summary: t.summary, minutes: t.minutes, steps: [], origin: "local" }, draft, input);
    // title and method are written from the fitted amounts: anything fitted to 0 g reads as absent
    const kept = (i: number) => ((bySlot[i]?.grams ?? 0) > 0 ? shortName(picks[i]) : "");
    recipe.title = cap(t.title(kept));
    recipe.steps = t.steps(kept).filter((x): x is RecipeStep => !!x);
    out.push(recipe);
  }
  return rank(out);
}

export interface DraftIngredient extends Resolved {
  grams: number;
  min?: number;
  max?: number; // undefined: fixed
  step: number;
}

export function finishRecipe(
  meta: Pick<Recipe, "id" | "title" | "summary" | "minutes" | "steps" | "origin">,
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

export function rank(recipes: Recipe[]): Recipe[] {
  return recipes.sort((a, b) => Number(b.fit.within) - Number(a.fit.within) || a.extras.length - b.extras.length || a.fit.worstPct - b.fit.worstPct);
}
