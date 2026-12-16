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
  raw?: string; // the receipt line or label text it came from
  source: "receipt" | "photo" | "typed" | "manual";
  per100g?: Macros; // when nutrition came from a live lookup
  nutritionSource?: string;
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
  perServing: Macros;
  fit: { within: boolean; worstPct: number; deltas: Macros };
  extras: string[]; // names to buy
  origin: "local" | "llm";
  cuisine?: string; // library recipes only; ideas from the model have none
}
