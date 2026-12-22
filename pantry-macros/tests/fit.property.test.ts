import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { fitGrams, total, type FitVar } from "../shared/fit";
import { FOODS, addMacros, macrosFor, ZERO, type Macros } from "../shared/foods";
import { fitAgainst } from "../shared/macros";
import { suggestRecipes } from "../shared/recipes";
import type { InventoryItem } from "../shared/types";

const per100g = fc
  .record({ protein: fc.double({ min: 0, max: 40, noNaN: true }), carbs: fc.double({ min: 0, max: 80, noNaN: true }), fat: fc.double({ min: 0, max: 60, noNaN: true }) })
  .filter((m) => m.protein + m.carbs + m.fat <= 100)
  .map((m): Macros => ({ ...m, kcal: m.protein * 4 + m.carbs * 4 + m.fat * 9 }));

const fitVar = fc
  .record({ per100g, lo: fc.integer({ min: 0, max: 150 }), span: fc.integer({ min: 0, max: 500 }), start: fc.double({ min: 0, max: 1, noNaN: true }), step: fc.constantFrom(1, 5, 10, 25) })
  .map(({ per100g, lo, span, start, step }): FitVar => ({ per100g, min: lo, max: lo + span, grams: lo + start * span, step }));

const target = fc
  .record({ protein: fc.integer({ min: 15, max: 80 }), carbs: fc.integer({ min: 0, max: 120 }), fat: fc.integer({ min: 5, max: 50 }) })
  .map((m): Macros => ({ ...m, kcal: m.protein * 4 + m.carbs * 4 + m.fat * 9 }));

const base = fc.constantFrom<Macros>(ZERO, { kcal: 90, protein: 0, carbs: 0, fat: 10 }, { kcal: 40, protein: 2, carbs: 6, fat: 1 });

const onStep = (g: number, v: FitVar) => Math.abs(g / v.step - Math.round(g / v.step)) < 1e-9 || g === v.min || g === v.max;

describe("fitGrams properties", () => {
  it("lands back on the step grid when a nudge starts at a bound (found by fast-check)", () => {
    const vars: FitVar[] = [
      { per100g: { protein: 0.0000015000000034150236, carbs: 17.105266907892563, fat: 0, kcal: 68.42107363157027 }, min: 91, max: 102, grams: 91, step: 10 },
      { per100g: ZERO, min: 0, max: 0, grams: 0, step: 1 },
    ];
    const [g] = fitGrams(vars, { kcal: 40, protein: 2, carbs: 6, fat: 1 }, { protein: 15, carbs: 0, fat: 5, kcal: 105 });
    expect([91, 100, 102]).toContain(g);
  });

  it("keeps every weight inside its bounds, never negative", () => {
    fc.assert(
      fc.property(fc.array(fitVar, { minLength: 1, maxLength: 4 }), base, target, (vars, b, t) => {
        fitGrams(vars, b, t).forEach((g, j) => {
          expect(g).toBeGreaterThanOrEqual(0);
          expect(g).toBeGreaterThanOrEqual(vars[j].min);
          expect(g).toBeLessThanOrEqual(vars[j].max);
        });
      }),
      { numRuns: 400 },
    );
  });

  it("gives kitchen weights: a whole number of steps, or a bound", () => {
    fc.assert(
      fc.property(fc.array(fitVar, { minLength: 1, maxLength: 4 }), base, target, (vars, b, t) => {
        fitGrams(vars, b, t).forEach((g, j) => expect(onStep(g, vars[j]), `${g} with step ${vars[j].step} in [${vars[j].min}, ${vars[j].max}]`).toBe(true));
      }),
      { numRuns: 400 },
    );
  });

  it("never fits worse than the weights it started from", () => {
    fc.assert(
      fc.property(fc.array(fitVar, { minLength: 1, maxLength: 4 }), base, target, (vars, b, t) => {
        const start = vars.map((v) => Math.min(v.max, Math.max(v.min, Math.round(v.grams / v.step) * v.step)));
        const worst = (xs: number[]) => fitAgainst(total(vars, xs, b), t, 0).worstPct;
        expect(worst(fitGrams(vars, b, t))).toBeLessThanOrEqual(worst(start) + 0.01); // 0.01 percentage points: float noise when a fixed food pins the worst macro
      }),
      { numRuns: 400 },
    );
  });
});

// Random pantries through the whole recipe engine
const pantry = fc.uniqueArray(fc.constantFrom(...FOODS.map((f) => f.id)), { minLength: 3, maxLength: 20 }).chain((ids) =>
  fc.tuple(fc.constant(ids), fc.array(fc.integer({ min: 20, max: 1500 }), { minLength: ids.length, maxLength: ids.length })),
);
const asInventory = ([ids, grams]: [string[], number[]]): InventoryItem[] =>
  ids.map((foodId, i) => ({ id: foodId, foodId, name: foodId, quantity: grams[i], unit: "g", grams: grams[i], uncertain: false, source: "typed" }));

describe("recipe engine properties", () => {
  it("never uses more of a pantry item than you have", () => {
    fc.assert(
      fc.property(pantry, target, fc.boolean(), (p, t, extras) => {
        const inventory = asInventory(p);
        const have = new Map(inventory.map((i) => [i.foodId, i.grams!]));
        for (const r of suggestRecipes({ inventory, staples: ["olive-oil", "salt", "black-pepper", "spices"], target: t, tolerance: 10, allowExtras: extras }))
          for (const ing of r.ingredients) if (ing.fromInventory) expect(ing.grams, `${r.id} ${ing.foodId}`).toBeLessThanOrEqual(have.get(ing.foodId!)!);
      }),
      { numRuns: 200 },
    );
  });

  it("totals equal the sum of the parts", () => {
    fc.assert(
      fc.property(pantry, target, (p, t) => {
        for (const r of suggestRecipes({ inventory: asInventory(p), staples: ["olive-oil", "salt"], target: t, tolerance: 10, allowExtras: true })) {
          const sum = r.ingredients.reduce((acc, i) => addMacros(acc, macrosFor(i.per100g, i.grams)), ZERO);
          for (const k of ["kcal", "protein", "carbs", "fat"] as const) expect(Math.abs(sum[k] - r.perServing[k])).toBeLessThan(0.01);
          for (const i of r.ingredients) expect(i.grams).toBeGreaterThan(0);
        }
      }),
      { numRuns: 200 },
    );
  });
});
