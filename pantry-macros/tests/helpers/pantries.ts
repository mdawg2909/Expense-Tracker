/**
 * Seeded random pantries for measuring how often the recipe engine finds
 * something to cook. Pack sizes are what UK supermarkets sell (drained weight
 * for tins), so a pantry looks like a week's shop, not a lab sample.
 */
import { DEFAULT_STAPLES, FOODS } from "../../shared/foods";
import { perMealTarget, PRESETS, PRESET_ORDER, type PresetId } from "../../shared/macros";
import { suggestRecipes } from "../../shared/recipes";
import type { InventoryItem } from "../../shared/types";

/** Grams in the packs a UK shop sells. */
export const PACKS: Record<string, number[]> = {
  "chicken-breast": [300, 650, 1000], "chicken-thigh": [500, 1000], "beef-mince-5": [500, 750], "beef-mince-10": [500, 750], ham: [125, 200, 400], "white-bread": [800], muesli: [750, 1000], "baked-beans": [415, 1660], "turkey-mince": [500],
  salmon: [240, 480], cod: [250, 500], "tuna-water": [110, 330, 440], eggs: [300, 600], tofu: [280, 400], prawns: [165, 225, 300],
  chickpeas: [240, 480], "kidney-beans": [240, 480], lentils: [500, 1000],
  "greek-yogurt-0": [450, 500, 1000], "milk-semi": [1136, 2272], cheddar: [200, 400], "cottage-cheese": [300, 600], feta: [200],
  "basmati-rice": [500, 1000], oats: [1000], "wholewheat-pasta": [500], pasta: [500, 1000], "sweet-potato": [1000], potatoes: [1000, 2000, 2500],
  "wholemeal-bread": [800], "tortilla-wraps": [372, 496], couscous: [500], quinoa: [300, 500],
  broccoli: [350], spinach: [200, 240], "red-onion": [450, 1000], "chopped-tomatoes": [400, 800], peas: [900], "red-pepper": [160, 480],
  carrots: [500, 1000], mushrooms: [250, 400], tomatoes: [250, 500], courgette: [400], garlic: [50],
  bananas: [600, 900], apples: [700, 1080], blueberries: [125, 150, 300], avocado: [150, 300], lemon: [60, 180],
  butter: [250], "peanut-butter": [340], honey: [340], "soy-sauce": [150],
  "egg-noodles": [250, 300], "rice-noodles": [200, 250], pitta: [360], naan: [260], mozzarella: [125, 250], parmesan: [100, 200],
  "cream-cheese-light": [180, 300], "coconut-milk-light": [400], cashews: [200], pesto: [190], sweetcorn: [198, 326], "green-beans": [200, 220],
  cauliflower: [600, 800], "butternut-squash": [900], lettuce: [200, 400], cucumber: [300], "spring-onions": [100], ginger: [50, 100],
  coriander: [30], lime: [45, 180], pineapple: [260, 432], "curry-paste": [165, 190], "mango-chutney": [340],
};

/** mulberry32: small, fast, and the same numbers on every machine. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NON_STAPLE = FOODS.filter((f) => !f.staple);
const PROTEIN = NON_STAPLE.filter((f) => f.role === "protein");

/** n pantries of 6–14 non-staple foods, each with at least one protein-role food. */
export function randomPantries(n: number, seed = 20261216): InventoryItem[][] {
  const r = rng(seed);
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)];
  const out: InventoryItem[][] = [];
  for (let k = 0; k < n; k++) {
    const size = 6 + Math.floor(r() * 9);
    const ids = new Set<string>([pick(PROTEIN).id]);
    while (ids.size < size) ids.add(pick(NON_STAPLE).id);
    out.push(
      [...ids].map((id) => {
        const grams = pick(PACKS[id] ?? [500]);
        return { id, foodId: id, name: id, quantity: grams, unit: "g", grams, uncertain: false, source: "typed" };
      }),
    );
  }
  return out;
}

export interface Reliability {
  preset: PresetId;
  atLeast3: number; // share of pantries with ≥ 3 recipes on target
  median: number; // median count on target
  none: number; // share of pantries with nothing on target
}

/** For each preset at 3 meals a day, ±10%, extras off. */
export function measure(pantries: InventoryItem[][]): Reliability[] {
  return PRESET_ORDER.map((preset) => {
    const target = perMealTarget({ preset, mode: "day", meals: 3, tolerance: 10, values: PRESETS[preset].day });
    const counts = pantries.map((inventory) => suggestRecipes({ inventory, staples: DEFAULT_STAPLES, target, tolerance: 10, allowExtras: false }).filter((x) => x.fit.within).length);
    const sorted = counts.slice().sort((a, b) => a - b);
    const mid = sorted.length >> 1;
    const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    return { preset, atLeast3: counts.filter((c) => c >= 3).length / counts.length, median, none: counts.filter((c) => c === 0).length / counts.length };
  });
}
