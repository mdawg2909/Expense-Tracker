import type { Macros } from "./foods";

export type PresetId = "cut" | "lean-bulk" | "maintenance" | "high-protein";

/**
 * Daily starting points for a roughly 80 kg adult who trains. Every value is
 * editable in the app; these are defaults, not prescriptions. Each one adds
 * up at 4/4/9 kcal per gram within 1%.
 */
export const PRESETS: Record<PresetId, { label: string; day: Macros }> = {
  cut: { label: "Cut", day: { kcal: 1900, protein: 180, carbs: 160, fat: 60 } },
  "lean-bulk": { label: "Lean bulk", day: { kcal: 2900, protein: 170, carbs: 375, fat: 80 } },
  maintenance: { label: "Maintenance", day: { kcal: 2500, protein: 150, carbs: 295, fat: 80 } },
  "high-protein": { label: "High protein", day: { kcal: 2400, protein: 200, carbs: 220, fat: 80 } },
};

export const PRESET_ORDER: PresetId[] = ["cut", "lean-bulk", "maintenance", "high-protein"];

export interface TargetSettings {
  preset: PresetId | "custom";
  mode: "day" | "meal";
  meals: number; // meals per day, used when mode is "day"
  tolerance: number; // ± percent
  values: Macros; // in the unit `mode` says
}

export const DEFAULT_TARGETS: TargetSettings = {
  preset: "high-protein",
  mode: "day",
  meals: 3,
  tolerance: 10,
  values: { ...PRESETS["high-protein"].day },
};

/** The same settings aimed at another preset, per day or per meal as they were. */
export function withPreset(t: TargetSettings, id: PresetId): TargetSettings {
  const day = PRESETS[id].day;
  const k = t.mode === "day" ? 1 : 1 / Math.max(1, t.meals);
  return { ...t, preset: id, values: { kcal: Math.round(day.kcal * k), protein: Math.round(day.protein * k), carbs: Math.round(day.carbs * k), fat: Math.round(day.fat * k) } };
}

/** kcal implied by the macros at 4/4/9. */
export const atwater = (m: Pick<Macros, "protein" | "carbs" | "fat">) => m.protein * 4 + m.carbs * 4 + m.fat * 9;

/** Returns a warning when kcal and macros disagree by more than 5%. */
export function consistency(m: Macros): { ok: boolean; implied: number; diffPct: number } {
  const implied = atwater(m);
  const diffPct = m.kcal > 0 ? ((implied - m.kcal) / m.kcal) * 100 : 0;
  return { ok: Math.abs(diffPct) <= 5, implied: Math.round(implied), diffPct };
}

/** The per-serving target a recipe aims at. */
export function perMealTarget(t: TargetSettings): Macros {
  if (t.mode === "meal") return { ...t.values };
  const n = Math.max(1, t.meals);
  return { kcal: t.values.kcal / n, protein: t.values.protein / n, carbs: t.values.carbs / n, fat: t.values.fat / n };
}

export const KEYS: (keyof Macros)[] = ["kcal", "protein", "carbs", "fat"];

/** Percent deviation per macro, and whether every one sits inside ±tol. */
export function fitAgainst(actual: Macros, target: Macros, tol: number) {
  const deltas = {} as Macros;
  let worst = 0;
  for (const k of KEYS) {
    const pct = target[k] > 0 ? ((actual[k] - target[k]) / target[k]) * 100 : 0;
    deltas[k] = pct;
    worst = Math.max(worst, Math.abs(pct));
  }
  return { within: worst <= tol + 1e-9, worstPct: worst, deltas };
}
