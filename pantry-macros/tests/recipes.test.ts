import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_STAPLES, macrosFor, addMacros, ZERO } from "../shared/foods";
import { consistency, perMealTarget, PRESETS, type TargetSettings } from "../shared/macros";
import { parseLines } from "../shared/receipt";
import { suggestRecipes } from "../shared/recipes";

const inventory = parseLines(readFileSync(new URL("../fixtures/uk-receipt.txt", import.meta.url), "utf8")).items;
const highProtein: TargetSettings = { preset: "high-protein", mode: "day", meals: 3, tolerance: 10, values: PRESETS["high-protein"].day };

describe("recipes from the fixture receipt", () => {
  const target = perMealTarget(highProtein);
  const recipes = suggestRecipes({ inventory, staples: DEFAULT_STAPLES, target, tolerance: 10, allowExtras: false });
  const within = recipes.filter((r) => r.fit.within);

  it("finds at least 3 recipes within ±10% of the High protein preset on every macro", () => {
    expect(within.length).toBeGreaterThanOrEqual(3);
    for (const r of within) {
      for (const k of ["kcal", "protein", "carbs", "fat"] as const) {
        expect(Math.abs(r.perServing[k] - target[k]) / target[k], `${r.title} ${k}`).toBeLessThanOrEqual(0.1);
      }
    }
  });

  it("uses only the inventory and staples when extras are off", () => {
    for (const r of recipes) {
      expect(r.extras).toEqual([]);
      for (const i of r.ingredients) expect(i.fromInventory || i.staple, `${r.title}: ${i.name}`).toBe(true);
    }
  });

  it("never uses more than the receipt bought", () => {
    for (const r of within) {
      for (const i of r.ingredients.filter((x) => x.fromInventory)) {
        const have = inventory.find((x) => x.foodId === i.foodId)!.grams!;
        expect(i.grams, `${r.title}: ${i.name}`).toBeLessThanOrEqual(have);
      }
    }
  });

  it("recomputes macros from per-100 g data, not from a stored guess", () => {
    for (const r of recipes) {
      const sum = r.ingredients.reduce((acc, i) => addMacros(acc, macrosFor(i.per100g, i.grams)), ZERO);
      expect(sum.kcal).toBeCloseTo(r.perServing.kcal, 6);
      expect(r.ingredients.every((i) => /^(CoFID 2021|FDC SR Legacy) \S+: /.test(i.nutritionSource))).toBe(true);
    }
  });

  it("caps extras at three and lists them to buy", () => {
    const withExtras = suggestRecipes({ inventory, staples: DEFAULT_STAPLES, target, tolerance: 10, allowExtras: true });
    expect(withExtras.some((r) => r.extras.length > 0)).toBe(true);
    for (const r of withExtras) expect(r.extras.length).toBeLessThanOrEqual(3);
  });
});

describe("targets", () => {
  it("every preset adds up at 4/4/9 within 1%", () => {
    for (const p of Object.values(PRESETS)) expect(Math.abs(consistency(p.day).diffPct)).toBeLessThan(1);
  });
  it("warns when custom macros do not add up", () => {
    expect(consistency({ kcal: 2000, protein: 250, carbs: 250, fat: 80 }).ok).toBe(false);
  });
  it("splits a day across meals, or takes per-meal values as given", () => {
    expect(perMealTarget(highProtein).protein).toBeCloseTo(66.67, 1);
    expect(perMealTarget({ ...highProtein, mode: "meal", values: { kcal: 700, protein: 60, carbs: 60, fat: 24 } }).kcal).toBe(700);
  });
});
