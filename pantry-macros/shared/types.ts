import type { Macros } from "./foods";

export type Unit = "g" | "ml" | "each";

export interface InventoryItem {
  id: string;
  foodId: string | null; // key into the bundled table, null when unmatched
  name: string;
  quantity: number | null; // in `unit`
  unit: Unit | null;
  grams: number | null; // best estimate of edible weight, null if unknown
  uncertain: boolean;
  reason?: string; // why it is flagged
  note?: string; // something assumed that is still sure, such as a usual pack size
  raw?: string; // the receipt line or label text it came from
  source: "receipt" | "photo" | "typed" | "manual";
  per100g?: Macros; // when nutrition came from a live lookup
  nutritionSource?: string;
  addedAt?: number; // when it came home, to know what to use first
  frozen?: boolean;
}

export interface Target extends Macros {}

export interface RecipeIngredient {
  foodId: string | null;
  name: string;
  grams: number; // per serving, raw
  cookedGrams?: number; // per serving once cooked, where the food has a cooked weight
  fromInventory: boolean;
  staple: boolean;
  extra: boolean; // has to be bought
  per100g: Macros;
  nutritionSource: string;
}

/** One spice of a recipe's blend, by the spoon. */
export interface RecipeSpice {
  id: string;
  name: string;
  tsp: number; // per serving; under 0.2 is a pinch
  buy?: boolean; // not on your spice rack
}

export interface RecipeStep {
  text: string;
  minutes?: number; // offers a timer in cook mode
}

export interface Recipe {
  id: string;
  title: string;
  summary: string;
  minutes: number;
  servings: number; // base servings the grams are written for (always 1 per serving internally)
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  spices?: RecipeSpice[]; // which spices the "Dried spices" weight is
  perServing: Macros;
  fit: { within: boolean; worstPct: number; deltas: Macros };
  extras: string[]; // names to buy
  origin: "local" | "llm" | "mine";
  uncounted?: string[]; // in your own recipe, what the food tables do not hold
  meal?: ("breakfast" | "lunch" | "dinner")[];
  cuisine?: string; // library recipes only; ideas from the model have none
}
