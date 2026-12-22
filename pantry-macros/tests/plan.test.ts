import { describe, expect, it } from "vitest";
import { aheadOf, pickMeals, planMeals } from "../shared/plan";
import { shortfall, refreshed } from "../shared/kitchen";
import { familyOf, suggestRecipes } from "../shared/recipes";
import { addLines, bought, removeLines } from "../shared/shopping";
import type { InventoryItem } from "../shared/types";

const target = { kcal: 800, protein: 66, carbs: 73, fat: 27 };
const base = { inventory: [] as InventoryItem[], staples: ["olive-oil", "salt", "black-pepper", "stock-cube", "spices"], target, tolerance: 10 };
const have = (foodId: string, grams: number): InventoryItem => ({ id: foodId, foodId, name: foodId, quantity: grams, unit: "g", grams, uncertain: false, source: "manual" });

describe("planning a week", () => {
  const p = planMeals({ ...base, days: 5, servings: 2 });

  it("gives that many different dinners, on target, not all one cuisine", () => {
    expect(p.meals).toHaveLength(5);
    expect(new Set(p.meals.map((r) => familyOf(r.id))).size).toBe(5);
    expect(new Set(p.meals.map((r) => r.cuisine)).size).toBeGreaterThanOrEqual(3);
    expect(p.meals.every((r) => r.fit.within && (!r.meal || r.meal.includes("dinner")))).toBe(true);
  });

  it("buys everything the plan needs, for everyone, once per food", () => {
    const need = new Map<string, number>();
    for (const r of p.meals) for (const i of r.ingredients) if (!i.staple) need.set(i.foodId!, (need.get(i.foodId!) ?? 0) + i.grams * 2);
    // bought in whole packs: two half limes are one lime
    const list = addLines([], p.buy);
    const home = bought(list.map((i) => ({ ...i, done: true }))).items;
    for (const [id, g] of need) expect(home.find((x) => x.foodId === id)?.grams ?? 0, id).toBeGreaterThanOrEqual(g * 0.85);
    expect(new Set(list.map((i) => i.foodId + (i.spice ?? ""))).size).toBe(list.length);
  });

  it("shares ingredients: fewer foods to buy than five picks on their own", () => {
    const alone = suggestRecipes({ ...base, allowExtras: true, browse: true }).filter((r) => r.fit.within && r.meal?.includes("dinner"));
    const seen = new Set<string>();
    const five = alone.filter((r) => !seen.has(familyOf(r.id)) && seen.add(familyOf(r.id))).slice(0, 5);
    const n = (rs: typeof five) => new Set(rs.flatMap((r) => r.ingredients.filter((i) => !i.staple).map((i) => i.foodId))).size;
    expect(n(p.meals)).toBeLessThanOrEqual(n(five));
  });

  it("starts with what is in the pantry", () => {
    const q = planMeals({ ...base, inventory: [have("chicken-breast", 1000), have("basmati-rice", 1000), have("broccoli", 700)], days: 3, servings: 1 });
    expect(q.meals[0].ingredients.some((i) => i.foodId === "chicken-breast")).toBe(true);
    expect(q.buy.find((l) => l.foodId === "basmati-rice")).toBeUndefined();
  });

  it("swaps one and keeps the others", () => {
    const q = planMeals({ ...base, days: 5, servings: 2, keep: p.meals.map((r, i) => (i === 2 ? null : r)), not: [p.meals[2].id] });
    expect(q.meals.map((r) => r.id).filter((_, i) => i !== 2)).toEqual(p.meals.map((r) => r.id).filter((_, i) => i !== 2));
    expect(q.meals[2].id).not.toBe(p.meals[2].id);
  });

  it("takes its lines off the list again without touching yours", () => {
    const mine = addLines([], [{ foodId: "basmati-rice", name: "Rice", grams: 200, recipe: "Mine" }]);
    expect(removeLines(addLines(mine, p.buy), p.buy).map((i) => [i.foodId, i.grams])).toEqual([["basmati-rice", 200]]);
  });
});

describe("what you put on the list yourself", () => {
  const line = { foodId: "basmati-rice", name: "Rice", grams: 200, recipe: "Pilaf" };
  it("stays when the dinner that shared it is swapped out", () => {
    const own = [{ id: "1", name: "Rice", done: false, foodId: "basmati-rice" }];
    const after = removeLines(addLines(own, [line]), [line]);
    expect(after).toEqual(own);
    const half = [{ ...own[0], grams: 500 }];
    expect(removeLines(addLines(half, [line]), [line])).toEqual(half);
  });
  it("goes when only the dinner needed it", () => {
    expect(removeLines(addLines([], [line]), [line])).toEqual([]);
  });
});

describe("cooking for more people", () => {
  it("only suggests what the pantry can feed", () => {
    const inventory = [have("chicken-breast", 220), have("basmati-rice", 1000), have("broccoli", 400), have("red-pepper", 320)];
    const chicken = (servings: number) => suggestRecipes({ ...base, inventory, allowExtras: false, servings }).filter((r) => r.ingredients.some((i) => i.foodId === "chicken-breast"));
    expect(chicken(1).length).toBeGreaterThan(0);
    for (const r of chicken(2)) expect(r.ingredients.find((i) => i.foodId === "chicken-breast")!.grams * 2).toBeLessThanOrEqual(220);
  });

  it("says what runs short when you add servings", () => {
    const inventory = [have("chicken-breast", 300), have("basmati-rice", 1000), have("broccoli", 400)];
    const r = suggestRecipes({ ...base, inventory, allowExtras: false }).find((x) => x.ingredients.some((i) => i.foodId === "chicken-breast"))!;
    expect(shortfall(r, 1, inventory)).toEqual([]);
    expect(shortfall(r, 4, inventory).find((s) => s.foodId === "chicken-breast")!.grams).toBeGreaterThan(200);
  });

  it("a saved recipe knows once you have bought its food", () => {
    const r = suggestRecipes({ ...base, allowExtras: true, browse: true }).find((x) => x.extras.length)!;
    const stocked = r.ingredients.map((i) => have(i.foodId!, 2000));
    expect(refreshed(r, stocked, base.staples, []).extras.filter((n) => r.ingredients.some((i) => i.name === n))).toEqual([]);
    expect(refreshed(r, [], base.staples, []).extras.length).toBeGreaterThan(0);
  });
});

describe("one thing to cook now", () => {
  const rs = suggestRecipes({ ...base, inventory: [have("chicken-breast", 600), have("eggs", 720), have("oats", 1000), have("milk-semi", 1000), have("basmati-rice", 1000), have("spinach", 240), have("broccoli", 400), have("bananas", 500)], allowExtras: false });
  it("offers breakfast in the morning and dinner at night", () => {
    expect(pickMeals(rs, { hour: 8, soon: [], recent: [] })[0].meal).toContain("breakfast");
    expect(pickMeals(rs, { hour: 19, soon: [], recent: [] })[0].meal).toContain("dinner");
  });
  it("does not repeat what you just cooked", () => {
    const first = pickMeals(rs, { hour: 19, soon: [], recent: [] })[0];
    expect(pickMeals(rs, { hour: 19, soon: [], recent: [first.id] })[0].id).not.toBe(first.id);
  });
  it("prefers what is about to go off", () => {
    expect(pickMeals(rs, { hour: 19, soon: ["spinach"], recent: [] })[0].ingredients.some((i) => i.foodId === "spinach")).toBe(true);
  });
});

describe("a week that does not go to plan", () => {
  const m = (day: string, done = false) => ({ day, done });
  it("moves a skipped dinner to tonight and shuffles the rest along", () => {
    expect(aheadOf([m("2026-12-08", true), m("2026-12-09"), m("2026-12-10"), m("2026-12-11")], "2026-12-10").map((x) => x.day)).toEqual(["2026-12-10", "2026-12-11", "2026-12-12"]);
  });
  it("leaves days still to come where they are", () => {
    expect(aheadOf([m("2026-12-30"), m("2027-01-02")], "2026-12-29").map((x) => x.day)).toEqual(["2026-12-30", "2027-01-02"]);
    expect(aheadOf([m("2026-12-31"), m("2026-12-31")], "2026-12-31")[1].day).toBe("2027-01-01");
  });
});
