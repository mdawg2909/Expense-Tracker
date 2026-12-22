import { describe, expect, it } from "vitest";
import { suggestRecipes, TEMPLATES } from "../shared/recipes";
import { DEFAULT_STAPLES } from "../shared/foods";
import type { InventoryItem } from "../shared/types";

const target = { kcal: 800, protein: 65, carbs: 75, fat: 27 };
const chicken: InventoryItem = { id: "c", foodId: "chicken-breast", name: "Chicken breast", quantity: 1000, unit: "g", grams: 1000, uncertain: false, source: "typed" };

describe("browse: every recipe, with what to buy", () => {
  it("shows recipes with an empty pantry, each listing what to buy", () => {
    const all = suggestRecipes({ inventory: [], staples: DEFAULT_STAPLES, target, tolerance: 10, allowExtras: true, browse: true });
    expect(all.length).toBeGreaterThanOrEqual(Math.floor(TEMPLATES.length * 0.9));
    expect(all.every((r) => r.extras.length > 0)).toBe(true);
  });
  it("with nothing in, opens on recipes that hit the target", () => {
    const all = suggestRecipes({ inventory: [], staples: DEFAULT_STAPLES, target, tolerance: 10, allowExtras: true, browse: true });
    const hits = all.filter((r) => r.fit.within).length;
    expect(hits).toBeGreaterThan(50);
    expect(all.slice(0, hits).every((r) => r.fit.within)).toBe(true);
  });
  it("puts recipes you can nearly make first", () => {
    const all = suggestRecipes({ inventory: [chicken], staples: DEFAULT_STAPLES, target, tolerance: 10, allowExtras: true, browse: true });
    const counts = all.map((r) => r.extras.length);
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
    expect(all[0].ingredients.some((i) => i.foodId === "chicken-breast" && !i.extra)).toBe(true);
  });
  it("leaves the pantry view as it was", () => {
    expect(suggestRecipes({ inventory: [], staples: DEFAULT_STAPLES, target, tolerance: 10, allowExtras: true })).toEqual([]);
  });
});
