import { toRecipe } from "../shared/mine";
import { describe, expect, it } from "vitest";
import { DEFAULT_STAPLES } from "../shared/foods";
import { findRecipes, ingredientRows } from "../shared/kitchen";
import { perMealTarget, PRESETS } from "../shared/macros";
import { suggestRecipes } from "../shared/recipes";
import { COMMON_SPICES } from "../shared/spices";

const target = perMealTarget({ preset: "high-protein", mode: "day", meals: 3, tolerance: 10, values: PRESETS["high-protein"].day });
const all = suggestRecipes({ inventory: [], staples: DEFAULT_STAPLES, spices: COMMON_SPICES, target, tolerance: 10, allowExtras: true, browse: true });

describe("ingredients as a cook reads them", () => {
  it("lists each spice by name with a spoon amount, never 'Dried spices'", () => {
    let spiced = 0;
    for (const r of all) {
      const rows = ingredientRows(r, 1);
      expect(rows.map((x) => x.name).join(), r.title).not.toMatch(/dried spices|^spices$/i);
      for (const sp of r.spices ?? []) {
        spiced++;
        const row = rows.find((x) => x.name === sp.name)!;
        expect(row.amount).toMatch(/tsp|tbsp|pinch/);
      }
    }
    expect(spiced).toBeGreaterThan(100);
  });
  it("scales spoons and grams with the servings", () => {
    const r = all.find((x) => x.spices?.some((s) => s.tsp === 0.5))!;
    const name = r.spices!.find((s) => s.tsp === 0.5)!.name;
    expect(ingredientRows(r, 1).find((x) => x.name === name)!.amount).toBe("½ tsp");
    expect(ingredientRows(r, 4).find((x) => x.name === name)!.amount).toBe("2 tsp");
    const first = r.ingredients[0];
    expect(ingredientRows(r, 2)[0].amount).toBe(first.grams * 2 >= 1000 ? `${+((first.grams * 2) / 1000).toFixed(2)} kg` : `${Math.round(first.grams * 2)} g`);
  });
  it("marks a spice you lack as one to buy, the rest as staples", () => {
    const r = all.find((x) => x.spices?.some((s) => s.buy))!;
    const rows = ingredientRows(r, 1);
    for (const s of r.spices!) expect(rows.find((x) => x.name === s.name)!.tag).toBe(s.buy ? "Buy" : "Staple");
  });
});

describe("finding a recipe", () => {
  it("matches title, cuisine, ingredients and spices, every word", () => {
    expect(findRecipes(all, "tikka", "any").every((r) => /tikka/i.test(r.title + r.summary))).toBe(true);
    expect(findRecipes(all, "chicken rice", "any").length).toBeGreaterThan(5);
    expect(findRecipes(all, "oregano", "any").every((r) => r.spices!.some((s) => s.id === "oregano") || /oregano/i.test(r.title + r.summary))).toBe(true);
    expect(findRecipes(all, "indian", "any").length).toBeGreaterThan(10);
    expect(findRecipes(all, "zzz", "any")).toEqual([]);
  });
  it("filters by meal and by time", () => {
    const b = findRecipes(all, "", "breakfast");
    expect(b.length).toBeGreaterThan(5);
    expect(b.every((r) => r.meal!.includes("breakfast"))).toBe(true);
    const q = findRecipes(all, "", "quick");
    expect(q.length).toBeGreaterThan(20);
    expect(q.every((r) => r.minutes <= 20)).toBe(true);
    expect(findRecipes(all, "", "any")).toHaveLength(all.length);
  });
});

describe("your own recipe on the page", () => {
  it("says some, not a weight, for a line with no amount", () => {
    const r = toRecipe({ id: "m", title: "T", serves: 1, minutes: 10, meal: [], ingredients: "broccoli", method: "" }, { inventory: [], staples: [], spices: [], target: { kcal: 800, protein: 60, carbs: 80, fat: 27 }, tolerance: 10 });
    expect(ingredientRows(r, 2)[0].amount).toBe("some");
  });
});
