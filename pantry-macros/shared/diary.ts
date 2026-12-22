/** What you ate today, what that leaves, and the portions waiting in the fridge. */
import { addMacros, FOOD_BY_ID, macrosFor, ZERO, type Macros } from "./foods";
import { atwater, KEYS, perMealTarget, type TargetSettings } from "./macros";
import { readIngredients } from "./mine";
import type { Recipe } from "./types";

export interface Entry {
  id: string;
  at: number;
  title: string;
  macros: Macros;
  recipeId?: string;
}

/** Portions left from something you cooked. */
export interface Leftover {
  id: string;
  at: number; // when it was cooked
  title: string;
  macros: Macros; // per portion
  portions: number;
  frozen: boolean;
  rice: boolean; // cooked rice keeps a day, not two
  recipeId?: string;
}

const uid = () => Math.random().toString(36).slice(2, 10);
const HOUR = 3_600_000;
const pad = (n: number) => String(n).padStart(2, "0");

/** The day a moment belongs to. It turns over at 4 am, so a midnight snack counts towards the evening. */
export function dayKey(at: number): string {
  const d = new Date(at - 4 * HOUR);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const dayNumber = (at: number) => {
  const [y, m, d] = dayKey(at).split("-").map(Number);
  return Date.UTC(y, m - 1, d) / (24 * HOUR);
};
/** Whole days from one moment to another, counted by the calendar. */
export const daysBetween = (from: number, to: number) => dayNumber(to) - dayNumber(from);

export const eatenOn = (diary: Entry[], day: string): Macros => diary.filter((e) => dayKey(e.at) === day).reduce((a, e) => addMacros(a, e.macros), ZERO);

const scale = (m: Macros, k: number): Macros => ({ kcal: m.kcal * k, protein: m.protein * k, carbs: m.carbs * k, fat: m.fat * k });

export function dayTarget(t: TargetSettings): Macros {
  return t.mode === "day" ? { ...t.values } : scale(t.values, Math.max(1, t.meals));
}

export interface NextMeal {
  target: Macros; // what the next plate should hold
  usual: Macros;
  left: Macros; // of the whole day, never below zero
  mealsLeft: number;
  changed: boolean; // the plate differs from the usual one because of what you ate
  done: boolean; // the day's energy is (nearly) used up
}

/** A plate may shrink or grow to make up for the day, but only so far. */
const LEAST = 0.65;
const MOST = 1.35;

export function nextMeal(t: TargetSettings, diary: Entry[], now: number): NextMeal {
  const usual = perMealTarget(t);
  const day = dayTarget(t);
  const today = diary.filter((e) => dayKey(e.at) === dayKey(now));
  const eaten = today.reduce((a, e) => addMacros(a, e.macros), ZERO);
  const left = { ...ZERO };
  for (const k of KEYS) left[k] = Math.max(0, day[k] - eaten[k]);
  // half a usual meal or more was a meal; less was a snack
  const meals = today.filter((e) => e.macros.kcal >= usual.kcal / 2).length;
  const mealsLeft = Math.max(1, Math.max(1, t.meals) - meals);
  const done = left.kcal < day.kcal * 0.12;
  if (!today.length || done) return { target: usual, usual, left, mealsLeft: done ? 0 : mealsLeft, changed: false, done };
  const target = { ...ZERO };
  for (const k of KEYS) target[k] = Math.min(usual[k] * MOST, Math.max(usual[k] * LEAST, left[k] / mealsLeft));
  target.kcal = Math.min(usual.kcal * MOST, Math.max(usual.kcal * LEAST, atwater(target))); // the plate still adds up
  return { target, usual, left, mealsLeft, changed: true, done };
}

/** "2 eggs, 1 banana" as a diary line. Null when nothing was typed. */
export function readSnack(text: string): { title: string; macros: Macros; unknown: string[] } | null {
  const lines = readIngredients(text.replace(/,|\band\b|\bwith\b/gi, "\n"));
  if (!lines.length) return null;
  const counted = lines.filter((l) => !l.problem);
  const names = (counted.length ? counted : lines).map((l) => l.name);
  const lower = names.map((n, i) => (i ? n.charAt(0).toLowerCase() + n.slice(1) : n));
  return {
    title: lower.length > 1 ? `${lower.slice(0, -1).join(", ")} and ${lower.at(-1)}` : lower[0],
    macros: lines.reduce((a, l) => (l.foodId && l.grams ? addMacros(a, macrosFor(FOOD_BY_ID[l.foodId].per100g, l.grams)) : a), ZERO),
    unknown: lines.filter((l) => l.problem).map((l) => l.name),
  };
}

export const ateRecipe = (r: Pick<Recipe, "id" | "title" | "perServing">, portions: number, at: number): Entry => ({ id: uid(), at, title: r.title, macros: scale(r.perServing, portions), recipeId: r.id });

export function keepLeftovers(r: Pick<Recipe, "id" | "title" | "perServing" | "ingredients">, portions: number, at: number, frozen: boolean): Leftover {
  return { id: uid(), at, title: r.title, macros: r.perServing, portions, frozen, rice: r.ingredients.some((i) => i.foodId === "basmati-rice"), recipeId: r.id };
}

/** Food Standards Agency advice: eat fridge leftovers within two days, rice within one. */
export function eatBy(l: Leftover, now: number): { daysLeft: number | null; text: string } {
  if (l.frozen) return { daysLeft: null, text: "In the freezer. Defrost it fully, then heat until steaming" };
  const daysLeft = (l.rice ? 1 : 2) - daysBetween(l.at, now);
  return { daysLeft, text: daysLeft < 0 ? "Past its best. Safer to bin it" : daysLeft === 0 ? "Eat today" : daysLeft === 1 ? "Eat by tomorrow" : `Eat within ${daysLeft} days` };
}

export function eatPortion(leftovers: Leftover[], id: string, at: number): { leftovers: Leftover[]; entry: Entry | null } {
  const l = leftovers.find((x) => x.id === id);
  if (!l) return { leftovers, entry: null };
  const eaten = Math.min(1, l.portions);
  return {
    leftovers: leftovers.map((x) => (x === l ? { ...x, portions: x.portions - eaten } : x)).filter((x) => x.portions > 0),
    entry: { id: uid(), at, title: l.title, macros: scale(l.macros, eaten), ...(l.recipeId ? { recipeId: l.recipeId } : {}) },
  };
}
