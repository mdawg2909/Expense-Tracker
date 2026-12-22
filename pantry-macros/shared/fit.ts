import { addMacros, macrosFor, type Macros, ZERO } from "./foods";
import { fitAgainst, KEYS } from "./macros";

export interface FitVar {
  per100g: Macros;
  grams: number;
  min: number;
  max: number;
  step: number; // rounding step in grams
}

/**
 * Bounded least squares on relative error: choose grams for each scalable
 * ingredient so the serving lands on the target. Fixed ingredients come in as
 * `base`. Coordinate descent with exact 1-D minimisation; the problem is a
 * convex quadratic over a box, so it converges.
 */
export function fitGrams(vars: FitVar[], base: Macros, target: Macros): number[] {
  const x = vars.map((v) => clamp(v.grams, v.min, v.max));
  const w = KEYS.map((k) => (target[k] > 0 ? 1 / target[k] : 0));
  // weight kcal a little less: it follows from the other three
  const weight = [0.7, 1, 1, 1];
  const coef = vars.map((v) => KEYS.map((k) => v.per100g[k] / 100));

  const residual = () => KEYS.map((k, i) => (base[k] + x.reduce((s, xi, j) => s + coef[j][i] * xi, 0) - target[k]) * w[i]);

  for (let iter = 0; iter < 400; iter++) {
    let moved = 0;
    for (let j = 0; j < x.length; j++) {
      const r = residual();
      let num = 0;
      let den = 0;
      for (let i = 0; i < 4; i++) {
        const a = coef[j][i] * w[i];
        num += weight[i] * a * r[i];
        den += weight[i] * a * a;
      }
      if (den === 0) continue;
      const next = clamp(x[j] - num / den, vars[j].min, vars[j].max);
      moved += Math.abs(next - x[j]);
      x[j] = next;
    }
    if (moved < 0.01) break;
  }

  // round to kitchen-friendly steps, then nudge each by one step if it helps
  const rounded = x.map((g, j) => clamp(Math.round(g / vars[j].step) * vars[j].step, vars[j].min, vars[j].max));
  const score = (xs: number[]) => fitAgainst(total(vars, xs, base), target, 0).worstPct;
  for (let pass = 0; pass < 3; pass++) {
    for (let j = 0; j < rounded.length; j++) {
      for (const d of [-1, 1] as const) {
        const trial = rounded.slice();
        trial[j] = clamp(nextOnGrid(trial[j], d, vars[j].step), vars[j].min, vars[j].max);
        if (score(trial) < score(rounded) - 1e-6) rounded[j] = trial[j];
      }
    }
  }
  return rounded;
}

export function total(vars: FitVar[], grams: number[], base: Macros = ZERO): Macros {
  return vars.reduce((acc, v, j) => addMacros(acc, macrosFor(v.per100g, grams[j])), base);
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The next whole step below (d = -1) or above (d = 1), so a weight that starts at a bound lands back on the grid. */
const nextOnGrid = (g: number, d: -1 | 1, step: number) => (d < 0 ? Math.ceil(g / step - 1 - 1e-9) : Math.floor(g / step + 1 + 1e-9)) * step;
