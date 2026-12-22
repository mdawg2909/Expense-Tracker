/** Plate view: a recipe shown without its calories, as a split plate and a few words. */
import type { Macros } from "./foods";
import { atwater } from "./macros";

export type Share = Omit<Macros, "kcal">;

/** Percent of the energy from each macro; the three add up to 100. */
export function plateShares(m: Macros): Share {
  const all = atwater(m);
  if (all <= 0) return { protein: 0, carbs: 0, fat: 0 };
  return { protein: (m.protein * 400) / all, carbs: (m.carbs * 400) / all, fat: (m.fat * 900) / all };
}

/** Where a serving sits against the target, in words: the thing furthest out. */
export function verdict(fit: { within: boolean; deltas: Macros }): string {
  if (fit.within) return "On target";
  const d = fit.deltas;
  const worst = (["kcal", "protein", "carbs", "fat"] as const).reduce((a, b) => (Math.abs(d[b]) > Math.abs(d[a]) ? b : a));
  if (worst === "kcal") return d.kcal > 0 ? "A bigger plate" : "A lighter plate";
  return `${d[worst] > 0 ? "Heavy" : "Low"} on ${worst}`;
}
