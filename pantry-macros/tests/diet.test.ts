import { describe, expect, it } from "vitest";
import { avoided, DIETS } from "../shared/diet";
import { FOOD_BY_ID } from "../shared/foods";
import { suggestRecipes } from "../shared/recipes";

const target = { kcal: 800, protein: 66, carbs: 73, fat: 27 };
const all = (avoid: Set<string>) => suggestRecipes({ inventory: [], staples: ["olive-oil", "salt", "black-pepper", "stock-cube", "spices"], target, tolerance: 10, allowExtras: true, browse: true, avoid });
const WORDS: Partial<Record<string, RegExp>> = {
  vegetarian: /\b(chicken|beef|mince|ham|turkey|salmon|cod|tuna|prawns?|fish)\b/i,
  vegan: /\b(chicken|beef|ham|turkey|salmon|cod|tuna|prawns?|eggs?|yoghurt|milk|cheddar|feta|parmesan|mozzarella|butter|honey|cheese)\b/i,
  "no-nuts": /\b(cashews?|peanut|pesto)\b/i,
  "no-dairy": /\b(yoghurt|cheddar|feta|parmesan|mozzarella|cheese)\b/i,
};

describe("food you do not eat", () => {
  it("only names foods that exist", () => {
    for (const d of DIETS) for (const id of d.foods) expect(FOOD_BY_ID[id], `${d.id}: ${id}`).toBeTruthy();
  });

  for (const d of DIETS)
    it(`${d.label}: no recipe uses or mentions it`, () => {
      const avoid = avoided([d.id], []);
      const rs = all(avoid);
      expect(rs.length, d.id).toBeGreaterThanOrEqual(8);
      for (const r of rs) {
        for (const i of r.ingredients) expect(avoid.has(i.foodId!), `${r.title}: ${i.name}`).toBe(false);
        const text = [r.title, r.summary, ...r.steps.map((s) => s.text)].join(" ").replace(/coconut milk|peanut butter|butter ?beans|butternut/gi, (m) => (d.id === "no-nuts" ? m : ""));
        const bad = WORDS[d.id]?.exec(text);
        expect(bad?.[0], `${r.id} ${r.title}: ${text}`).toBeUndefined();
      }
    });

  it("leaves out one disliked food", () => {
    expect(all(avoided([], ["mushrooms"])).every((r) => r.ingredients.every((i) => i.foodId !== "mushrooms"))).toBe(true);
  });
});
