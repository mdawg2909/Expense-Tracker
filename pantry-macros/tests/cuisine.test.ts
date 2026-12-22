import { describe, expect, it } from "vitest";
import { cuisineLabel, cuisinesOf, suggestRecipes } from "../shared/recipes";
import { DEFAULT_STAPLES } from "../shared/foods";

const all = () =>
  suggestRecipes({ inventory: [], staples: DEFAULT_STAPLES, target: { kcal: 800, protein: 65, carbs: 75, fat: 27 }, tolerance: 10, allowExtras: true, browse: true });

describe("recipes by cuisine", () => {
  it("every library recipe carries its cuisine", () => {
    const rs = all();
    expect(rs.length).toBeGreaterThan(100);
    expect(rs.every((r) => typeof r.cuisine === "string" && r.cuisine.length > 0)).toBe(true);
  });

  it("lists each cuisine once, biggest first, with counts that add up", () => {
    const rs = all();
    const groups = cuisinesOf(rs);
    expect(new Set(groups.map((g) => g.cuisine)).size).toBe(groups.length);
    expect(groups.reduce((n, g) => n + g.count, 0)).toBe(rs.length);
    for (let i = 1; i < groups.length; i++) expect(groups[i - 1].count).toBeGreaterThanOrEqual(groups[i].count);
    expect(groups.length).toBeGreaterThanOrEqual(8);
  });

  it("short labels drop the -style suffix", () => {
    expect(cuisineLabel("Thai-style")).toBe("Thai");
    expect(cuisineLabel("British")).toBe("British");
    expect(cuisineLabel(undefined)).toBe("Other");
  });
});
