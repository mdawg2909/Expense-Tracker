import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { FOODS, FOOD_BY_ID, sourceLabel } from "../shared/foods";
import { atwater } from "../shared/macros";
import { suggestRecipes } from "../shared/recipes";
import { parseLines } from "../shared/receipt";
import { perMealTarget, DEFAULT_TARGETS } from "../shared/macros";

describe("nutrition comes from a source row", () => {
  it("every food names its database, code and row", () => {
    for (const f of FOODS) {
      expect(["CoFID 2021", "FDC SR Legacy", "FDC Foundation"], f.id).toContain(f.source.db);
      expect(f.source.code, f.id).toMatch(/^\d{2}-\d{3,4}$|^\d{6}$/);
      expect(f.source.name.length, f.id).toBeGreaterThan(2);
      expect(["available", "by-difference"], f.id).toContain(f.carbBasis);
    }
  });

  it("chicken breast is a UK CoFID meat row", () => {
    expect(FOOD_BY_ID["chicken-breast"].source.db).toBe("CoFID 2021");
    expect(FOOD_BY_ID["chicken-breast"].source.code).toMatch(/^18-/);
  });

  it("shows where a number came from in words", () => {
    expect(sourceLabel(FOOD_BY_ID["chicken-breast"])).toMatch(/^CoFID 2021 18-\d+: /);
  });

  it("energy agrees with 4/4/9 within 15%", () => {
    for (const f of FOODS) {
      if (f.per100g.kcal < 20) continue; // salt, mushrooms: a rounding wobble is most of the number
      const implied = atwater(f.per100g);
      expect(Math.abs(implied - f.per100g.kcal) / f.per100g.kcal, `${f.id}: ${f.per100g.kcal} kcal vs ${implied.toFixed(0)}`).toBeLessThan(0.15);
    }
  });
});

describe("cooked weights", () => {
  it("rice roughly triples", () => {
    expect(FOOD_BY_ID["basmati-rice"].cookedYield).toBeGreaterThan(2.5);
    expect(FOOD_BY_ID["basmati-rice"].cookedYield).toBeLessThan(3.2);
  });
  it("chicken breast loses about a quarter", () => {
    expect(FOOD_BY_ID["chicken-breast"].cookedYield).toBeGreaterThan(0.65);
    expect(FOOD_BY_ID["chicken-breast"].cookedYield).toBeLessThan(0.8);
  });
  it("milk, yoghurt and oil have no cooked weight", () => {
    for (const id of ["milk-semi", "greek-yogurt-0", "olive-oil"]) expect(FOOD_BY_ID[id].cookedYield, id).toBeUndefined();
  });
  it("recipes give the cooked weight only where there is one", () => {
    const receipt = readFileSync("fixtures/uk-receipt.txt", "utf8");
    const recipes = suggestRecipes({ inventory: parseLines(receipt).items, staples: ["olive-oil", "salt", "black-pepper", "spices", "stock-cube"], target: perMealTarget(DEFAULT_TARGETS), tolerance: 10, allowExtras: false });
    const all = recipes.flatMap((r) => r.ingredients);
    const rice = all.find((i) => i.foodId === "basmati-rice");
    expect(rice?.cookedGrams).toBe(Math.round((rice!.grams * FOOD_BY_ID["basmati-rice"].cookedYield!) / 5) * 5);
    for (const i of all.filter((i) => i.foodId && !FOOD_BY_ID[i.foodId].cookedYield)) expect(i.cookedGrams, i.foodId!).toBeUndefined();
  });
});

describe("the import", () => {
  it.runIf(existsSync("data/raw/cofid-2021.xlsx"))("gives the same file every time", () => {
    const before = readFileSync("shared/nutrition.generated.json", "utf8");
    execFileSync("python3", ["scripts/import_nutrition.py"]);
    expect(readFileSync("shared/nutrition.generated.json", "utf8")).toBe(before);
  });
});
