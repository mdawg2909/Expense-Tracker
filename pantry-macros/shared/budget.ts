/** Targets that can be eaten and that add up: calories are a budget, and the macros share it at 4, 4 and 9 kcal per gram. */
import type { Macros } from "./foods";
import { atwater, DEFAULT_TARGETS, KEYS, withPreset, type TargetSettings } from "./macros";

type Macro = "protein" | "carbs" | "fat";
const MACROS: Macro[] = ["protein", "carbs", "fat"];
const PER_GRAM: Record<Macro, number> = { protein: 4, carbs: 4, fat: 9 };

/** General limits for an adult, for a whole day. They stop slips of the thumb; they are not advice. */
export const DAY_KCAL = [1200, 6000] as const;
export const DAY_PROTEIN = 300; // g
/** The least and most of the calories each macro may be. Wide enough for a low carb diet chosen on purpose. */
export const SHARE: Record<Macro, readonly [number, number]> = { protein: [0.1, 0.45], carbs: [0.05, 0.7], fat: [0.2, 0.7] };

const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v));
/** How many plates the numbers are split over: one when they are for the day. */
export const partsOf = (t: Pick<TargetSettings, "mode" | "meals">) => (t.mode === "meal" ? Math.max(1, t.meals) : 1);

/**
 * What one number may be, given the others, in whole grams or kcal. With
 * `follow` (calories hidden) the other macros stay put and calories move.
 */
export function rangeFor(m: Macros, key: keyof Macros, parts: number, follow = false): [number, number] {
  const day = [DAY_KCAL[0] / parts, DAY_KCAL[1] / parts];
  if (key === "kcal") return [Math.ceil(day[0]), Math.floor(day[1])];
  const per = PER_GRAM[key];
  let lo: number, hi: number; // kcal from this macro
  if (follow) {
    const others = MACROS.filter((k) => k !== key);
    const rest = others.reduce((a, k) => a + m[k] * PER_GRAM[k], 0);
    const [least, most] = SHARE[key];
    lo = Math.max((least / (1 - least)) * rest, day[0] - rest, ...others.map((k) => (m[k] * PER_GRAM[k]) / SHARE[k][1] - rest));
    hi = Math.min((most / (1 - most)) * rest, day[1] - rest, ...others.map((k) => (m[k] * PER_GRAM[k]) / SHARE[k][0] - rest));
  } else {
    const [least, most] = SHARE[key];
    lo = least * m.kcal;
    hi = most * m.kcal;
    if (key !== "protein") {
      const rest = m.kcal - m.protein * 4;
      const other = SHARE[key === "carbs" ? "fat" : "carbs"];
      lo = Math.max(lo, rest - other[1] * m.kcal);
      hi = Math.min(hi, rest - other[0] * m.kcal);
    }
  }
  if (key === "protein") hi = Math.min(hi, (DAY_PROTEIN / parts) * 4);
  const range: [number, number] = [Math.ceil(lo / per - 1e-9), Math.floor(hi / per + 1e-9)];
  // no whole gram of room either way: it stays where it is
  return range[0] <= range[1] ? range : [Math.round(m[key]), Math.round(m[key])];
}

/** Carbs and fat share what protein leaves, in the proportion they had, to the exact kcal. */
function shareRest(kcal: number, protein: number, was: Pick<Macros, "carbs" | "fat">): Macros {
  const from = was.carbs * 4 + was.fat * 9;
  const fatShare = from > 0 ? (was.fat * 9) / from : 0.45;
  const [lo, hi] = rangeFor({ kcal, protein, carbs: 0, fat: 0 }, "fat", 1);
  const want = clamp(((kcal - protein * 4) * fatShare) / 9, [lo, hi]);
  // whole grams only add up exactly when fat leaves a multiple of four
  let fat = Math.round(want);
  for (const f of [0, 1, -1, 2, -2, 3, -3].map((d) => Math.round(want) + d))
    if (f >= lo && f <= hi && (kcal - f * 9) % 4 === 0) {
      fat = f;
      break;
    }
  return { kcal, protein, carbs: Math.round((kcal - protein * 4 - fat * 9) / 4), fat };
}

/** One number typed: held to its limits, with the others moved so it all adds up. */
export function editTarget(m: Macros, key: keyof Macros, typed: number, parts: number, follow = false): { values: Macros; held: boolean } {
  const now: Macros = { kcal: Math.round(m.kcal), protein: Math.round(m.protein), carbs: Math.round(m.carbs), fat: Math.round(m.fat) };
  const want = Math.round(typed);
  const v = clamp(want, rangeFor(now, key, parts, follow));
  const held = v !== want;
  if (follow && key !== "kcal") {
    const values = { ...now, [key]: v };
    return { values: { ...values, kcal: atwater(values) }, held };
  }
  if (key === "carbs") return { values: { ...now, carbs: v, fat: Math.round((now.kcal - now.protein * 4 - v * 4) / 9) }, held };
  if (key === "fat") return { values: { ...now, fat: v, carbs: Math.round((now.kcal - now.protein * 4 - v * 9) / 4) }, held };
  const kcal = key === "kcal" ? v : now.kcal;
  const protein = key === "protein" ? v : clamp(now.protein, rangeFor({ ...now, kcal }, "protein", parts));
  return { values: shareRest(kcal, protein, now), held };
}

/** Targets saved before there were limits, or in an edited backup. Good ones come back untouched. */
export function sane(t: TargetSettings): TargetSettings {
  const m = t.values;
  if (!KEYS.every((k) => Number.isFinite(m?.[k]) && m[k] >= 0) || m.kcal <= 0) return withPreset({ ...DEFAULT_TARGETS, ...t }, "high-protein");
  const parts = partsOf(t);
  const near = (v: number, lo: number, hi: number) => v >= lo * 0.95 && v <= hi * 1.05;
  const energy = near(m.kcal, DAY_KCAL[0] / parts, DAY_KCAL[1] / parts);
  const protein = near(m.protein, (SHARE.protein[0] * m.kcal) / 4, Math.min((SHARE.protein[1] * m.kcal) / 4, DAY_PROTEIN / parts));
  const shares = MACROS.every((k) => near(m[k] * PER_GRAM[k], SHARE[k][0] * m.kcal, SHARE[k][1] * m.kcal));
  if (energy && protein && shares && Math.abs(atwater(m) - m.kcal) <= Math.max(5, m.kcal * 0.01)) return t;
  const kcal = clamp(Math.round(m.kcal), rangeFor(m, "kcal", parts));
  // protein nobody could eat says nothing about what was meant, so it starts again at 30%
  const grams = clamp(Math.round(protein ? m.protein : (kcal * 0.3) / 4), rangeFor({ ...m, kcal }, "protein", parts));
  return { ...t, values: shareRest(kcal, grams, m) };
}

/** Why numbers typed off a packet cannot be right, or null. Calories may top the macros (alcohol, fibre), not fall far short. */
export function snackProblem(m: Macros): "size" | "sum" | null {
  if (KEYS.some((k) => m[k] < 0) || m.kcal > 5000 || atwater(m) > 5000) return "size";
  return atwater(m) > m.kcal * 1.25 + 25 ? "sum" : null;
}
