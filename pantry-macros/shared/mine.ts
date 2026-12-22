/**
 * Your own recipes. They are kept as you typed them and read again each time,
 * so a better food table improves an old recipe. The amounts stay yours: they
 * are never resized to the target, only compared with it.
 */
import { addMacros, FOOD_BY_ID, macrosFor, sourceLabel, ZERO } from "./foods";
import { fitAgainst } from "./macros";
import { gramsPerTsp } from "./measure";
import { parseLines } from "./receipt";
import { SPICE_BY_ID, spiceIn } from "./spices";
import type { InventoryItem, Recipe, RecipeIngredient, RecipeSpice, RecipeStep, Target } from "./types";

export interface MyRecipe {
  id: string;
  title: string;
  serves: number;
  minutes: number;
  meal: ("breakfast" | "lunch" | "dinner")[];
  ingredients: string; // one a line
  method: string; // one step a line
}

export interface ReadLine {
  name: string;
  foodId: string | null;
  grams: number | null; // for the whole recipe
  spice?: string;
  tsp?: number;
  problem?: "unknown" | "amount"; // left out of the macros until it is fixed
}

const FRACTIONS: Record<string, number> = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3 };
const NUM = String.raw`(?:\d+\s+\d\/\d|\d+\/\d+|\d+(?:\.\d+)?\s*[½¼¾⅓⅔]?|[½¼¾⅓⅔])`;
const UNIT = String.raw`(?:kg|g|grams?|ml|millilit(?:re|er)s?|l|lit(?:re|er)s?|tsps?|teaspoons?|tbsps?|tablespoons?)`;

function number(s: string): number {
  const t = s.trim();
  const mixed = t.match(/^(\d+)\s+(\d)\/(\d)$/);
  if (mixed) return +mixed[1] + +mixed[2] / +mixed[3];
  const over = t.match(/^(\d+)\/(\d+)$/);
  if (over) return +over[2] ? +over[1] / +over[2] : 0;
  const last = FRACTIONS[t.at(-1)!];
  return last ? (parseFloat(t) || 0) + last : parseFloat(t);
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "2 x 400g tins chopped tomatoes", "1½ tbsp olive oil", "half a lemon", "Chicken breast 300g". */
export function readIngredient(line: string): ReadLine | null {
  let s = line.trim().replace(/^[-*•]\s*/, "").replace(/\([^)]*\)/g, " ").replace(/,.*$/, "").replace(/\s+/g, " ").trim();
  if (!s) return null;
  s = s.replace(/^half (?:an? )?/i, "½ ").replace(/^(?:a|an|one) (?!little|few)/i, "1 ");
  let amount: number | null = null;
  let unit = "";
  let times = 1;
  const multi = s.match(new RegExp(`^(\\d+)\\s*[x×]\\s*(?=${NUM}\\s*${UNIT}\\b)`, "i"));
  if (multi) [times, s] = [+multi[1], s.slice(multi[0].length)];
  const lead = s.match(new RegExp(`^(${NUM})\\s*(${UNIT}\\b)?\\s*`, "i"));
  const tail = s.match(new RegExp(`\\s(${NUM})\\s*(${UNIT})$`, "i"));
  if (lead) [amount, unit, s] = [number(lead[1]), (lead[2] ?? "").toLowerCase(), s.slice(lead[0].length)];
  else if (tail) [amount, unit, s] = [number(tail[1]), tail[2].toLowerCase(), s.slice(0, tail.index)];
  const pinch = /^(?:\d+ )?(?:big |good |small )?pinch(?:es)?\b/i.test(s);
  s = s.replace(/^(?:big |good |small )?pinch(?:es)? /i, "").replace(/^of /i, "");
  const tin = /^(?:tins?|cans?)\b/i.test(s);
  s = s.replace(/^(?:tins?|cans?|cloves?|slices?|cubes?|heaped|level|large|medium|small|handful) (?:of )?/i, "").replace(/^(?:of|large|medium|small) /i, "").trim();
  if (!s) return null;
  if (amount != null) amount *= times;

  const spoon = /^t(?:sp|easp)/.test(unit) ? 1 : /^t(?:bsp|ablesp)/.test(unit) ? 3 : 0;
  const cooked = /\bcooked\b/i.test(s);
  const item = parseLines(s, "typed").items[0];
  const food = item?.foodId && !item.uncertain ? FOOD_BY_ID[item.foodId] : undefined;
  const spice = !food || food.id === "spices" ? spiceIn(s) : undefined;
  if (spice) {
    const tsp = pinch || amount == null ? 0.1 : spoon ? amount * spoon : unit ? amount / spice.gramsPerTsp : amount;
    return { name: spice.name, foodId: "spices", grams: tsp * spice.gramsPerTsp, spice: spice.id, tsp };
  }

  if (!food) {
    const per = /^kg|^l/.test(unit) ? 1000 : /^[gm]/.test(unit) ? 1 : spoon * 5;
    return { name: cap(s), foodId: null, grams: amount != null && per ? amount * per : null, problem: "unknown" };
  }

  let grams: number | null = null;
  if (amount != null) {
    if (spoon) grams = amount * spoon * gramsPerTsp(food.id);
    else if (/^k/.test(unit)) grams = amount * 1000;
    else if (/^g/.test(unit)) grams = amount;
    else if (/^m/.test(unit)) grams = amount * density(food.id);
    else if (/^l/.test(unit)) grams = amount * 1000 * density(food.id);
    else if (tin) grams = amount * (food.unitName === "tin" ? food.unitGrams! : food.pack ?? 400);
    else if (food.unitGrams && food.unitName !== "litre" && food.unitName !== "loaf") grams = amount * food.unitGrams;
    else if (food.unitName === "loaf") grams = amount * 40; // a recipe counts slices
  } else if (pinch) grams = 0.5;
  else if (food.staple) grams = 1; // "salt", "oil for frying": a little
  if (grams != null && cooked && food.cookedYield) grams /= food.cookedYield; // the tables are for raw weights
  return grams == null ? { name: food.name, foodId: food.id, grams: null, problem: "amount" } : { name: food.name, foodId: food.id, grams };
}

const density = (id: string) => (FOOD_BY_ID[id]?.unitName === "litre" ? FOOD_BY_ID[id].unitGrams! / 1000 : id === "olive-oil" ? 0.91 : 1);

export const readIngredients = (text: string): ReadLine[] => text.split(/\r?\n/).map(readIngredient).filter((x): x is ReadLine => !!x);

function readSteps(text: string): RecipeStep[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/^(?:step\s*)?\d+\s*[.):]\s*|^[-*•]\s*/i, ""))
    .filter(Boolean)
    .map((t) => {
      const m = t.match(/(\d+)(?:\s*(?:-|–|to)\s*\d+)?\s*min(?:ute)?s?\b/i);
      return m && +m[1] > 0 ? { text: t, minutes: +m[1] } : { text: t };
    });
}

export interface MineContext {
  inventory: InventoryItem[];
  staples: string[];
  spices: string[];
  target: Target;
  tolerance: number;
}

export function toRecipe(my: MyRecipe, ctx: MineContext): Recipe {
  const serves = Math.max(1, my.serves || 1);
  const rows = new Map<string, RecipeIngredient>();
  const spices = new Map<string, RecipeSpice>();
  const uncounted: string[] = [];
  for (const line of readIngredients(my.ingredients)) {
    if (line.problem) uncounted.push(line.name);
    const food = line.foodId ? FOOD_BY_ID[line.foodId] : undefined;
    const grams = (line.grams ?? 0) / serves;
    if (line.spice) {
      const was = spices.get(line.spice);
      spices.set(line.spice, { id: line.spice, name: SPICE_BY_ID[line.spice].name, tsp: (was?.tsp ?? 0) + line.tsp! / serves, ...(ctx.spices.includes(line.spice) ? {} : { buy: true }) });
    }
    const key = food?.id ?? line.name.toLowerCase();
    const was = rows.get(key);
    if (was) {
      was.grams += grams;
      continue;
    }
    const held = ctx.inventory.filter((i) => (food ? i.foodId === food.id : i.name.toLowerCase() === key));
    const have = held.some((i) => i.grams == null) ? Infinity : held.reduce((a, i) => a + (i.grams ?? 0), 0);
    const staple = !!food && (food.id === "spices" || ctx.staples.includes(food.id));
    const fromInventory = held.length > 0 && have >= grams / 2;
    rows.set(key, {
      foodId: food?.id ?? null, name: food?.name ?? line.name, grams, fromInventory, staple: staple && !fromInventory, extra: !fromInventory && !staple,
      per100g: food?.per100g ?? ZERO, nutritionSource: food ? sourceLabel(food) : "Not in the food tables, so not counted",
    });
  }
  const ingredients = [...rows.values()];
  for (const i of ingredients) {
    const y = i.foodId ? FOOD_BY_ID[i.foodId].cookedYield : undefined;
    if (y) i.cookedGrams = Math.round((i.grams * y) / 5) * 5;
  }
  const perServing = ingredients.reduce((a, i) => addMacros(a, macrosFor(i.per100g, i.grams)), ZERO);
  const blend = [...spices.values()];
  return {
    id: my.id, title: my.title.trim() || "My recipe", summary: "Your own recipe, in the amounts you wrote.", minutes: my.minutes, servings: 1, ingredients, steps: readSteps(my.method),
    ...(blend.length ? { spices: blend } : {}),
    perServing, fit: fitAgainst(perServing, ctx.target, ctx.tolerance),
    extras: [...ingredients.filter((i) => i.extra).map((i) => i.name), ...blend.filter((x) => x.buy).map((x) => x.name)],
    origin: "mine", cuisine: "Yours", meal: my.meal, ...(uncounted.length ? { uncounted } : {}),
  };
}

/** All of yours, fewest things to buy first. */
export const minesFor = (mine: MyRecipe[], ctx: MineContext): Recipe[] => mine.map((m) => toRecipe(m, ctx)).sort((a, b) => a.extras.length - b.extras.length);
