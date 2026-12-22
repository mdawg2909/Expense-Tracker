import { FOOD_BY_ID } from "./foods";
import { spoons } from "./spices";

/** Grams in a level teaspoon, for what a cook spoons rather than weighs. */
const PER_TSP: Record<string, number> = {
  "olive-oil": 4.5, honey: 7, "soy-sauce": 5.5, "peanut-butter": 5.3, pesto: 5, "curry-paste": 5, "mango-chutney": 6, salt: 6, "black-pepper": 2.3, butter: 4.7,
};
/** For anything else, about a teaspoon of water. */
export const gramsPerTsp = (foodId: string) => PER_TSP[foodId] ?? 5;
/** One of these is a slice, whatever a whole one weighs. */
const SLICE: Record<string, number> = { "white-bread": 40, "wholemeal-bread": 40 };

const plural = (n: number, one: string) => `${one}${n <= 1 ? "" : one.endsWith("o") ? "es" : "s"}`;

/** The amount as a kitchen counts it ("2 eggs", "1½ tbsp"), to go beside the grams. Null when grams are clearest. */
export function householdAmount(foodId: string | null, grams: number): string | null {
  if (!foodId || grams <= 0) return null;
  if (PER_TSP[foodId]) {
    const tsp = grams / PER_TSP[foodId];
    return spoons(tsp > 1 ? Math.round(tsp * 2) / 2 : tsp); // nobody measures 2¾ teaspoons of oil
  }
  const f = FOOD_BY_ID[foodId];
  const each = SLICE[foodId] ?? f?.unitGrams;
  const one = SLICE[foodId] ? "slice" : f?.unitName;
  if (!each || !one || one === "litre") return null;
  const halves = Math.round((grams / each) * 2);
  if (halves === 0) return null;
  const n = halves / 2;
  return `${Math.floor(n) || ""}${n % 1 ? "½" : ""} ${plural(n, one)}`;
}
