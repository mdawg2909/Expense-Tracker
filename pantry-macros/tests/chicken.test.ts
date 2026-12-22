import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_STAPLES } from "../shared/foods";
import { perMealTarget, PRESETS } from "../shared/macros";
import { addToPantry } from "../shared/pantry";
import { chickenLed, leadOf, offer, planMeals } from "../shared/plan";
import { quickMeals } from "../shared/quick";
import { parseLines } from "../shared/receipt";
import { suggestRecipes } from "../shared/recipes";
import { COMMON_SPICES } from "../shared/spices";

const inventory = addToPantry([], parseLines(readFileSync(new URL("../fixtures/uk-receipt.txt", import.meta.url), "utf8")).items).inventory;
const e = { inventory, staples: DEFAULT_STAPLES, spices: COMMON_SPICES, tolerance: 10, target: perMealTarget({ preset: "high-protein", mode: "day", meals: 3, tolerance: 10, values: PRESETS["high-protein"].day }) };
const own = suggestRecipes({ ...e, allowExtras: false });

describe("chicken leads when there is chicken in", () => {
  it("knows a dish by its meat: chicken, beef or fish, or neither", () => {
    const by = (id: string) => leadOf(own.find((r) => r.ingredients.some((i) => i.foodId === id))!);
    expect(by("chicken-breast")).toBe("chicken");
    expect(by("beef-mince-5")).toBe("less");
    expect(by("tuna-water")).toBe("less");
  });

  it("puts two chicken dishes first, and at most one beef or fish dish in the first six", () => {
    const top = chickenLed(own.filter((r) => r.fit.within)).slice(0, 6).map(leadOf);
    expect(top.slice(0, 2)).toEqual(["chicken", "chicken"]);
    expect(top.filter((l) => l === "less").length).toBeLessThanOrEqual(1);
  });

  it("loses and repeats nothing, and never puts a longer shop above a shorter one", () => {
    const all = suggestRecipes({ ...e, allowExtras: true, browse: true });
    const led = chickenLed(all);
    expect(new Set(led.map((r) => r.id))).toEqual(new Set(all.map((r) => r.id)));
    expect(led).toHaveLength(all.length);
    expect(led.map((r) => r.extras.length)).toEqual(all.map((r) => r.extras.length));
  });

  it("keeps groups apart when told what sets them apart", () => {
    const all = suggestRecipes({ ...e, allowExtras: true, browse: true }).slice(0, 40);
    const half = new Set(all.slice(0, 20).map((r) => r.id));
    const led = chickenLed(all, (r) => String(half.has(r.id)));
    expect(new Set(led.slice(0, 20).map((r) => r.id))).toEqual(half);
  });

  it("offers chicken tonight when chicken and mince both need using", () => {
    const today = offer(own, [], { hour: 19, soon: ["chicken-breast", "beef-mince-5"], recent: [], tolerance: 10 });
    expect(leadOf(today[0])).toBe("chicken");
  });

  it("still offers the mince when only the mince will not keep", () => {
    const today = offer(own, [], { hour: 19, soon: ["beef-mince-5"], recent: [], tolerance: 10 });
    expect(today[0].ingredients.some((i) => i.foodId === "beef-mince-5")).toBe(true);
  });

  it("starts quick dinners with chicken when the fit and the shop are as good", () => {
    const { twenty } = quickMeals({ ...e, inventory: [] }, 19);
    const equal = twenty.filter((r) => r.fit.within && r.meal?.includes("dinner") && r.extras.length === twenty[0].extras.length);
    expect(new Set(equal.map(leadOf)).size).toBeGreaterThan(1); // there is a choice to make
    expect(leadOf(twenty[0])).toBe("chicken");
  });

  it("does not put chicken that misses the target above mince that hits it", () => {
    expect(quickMeals(e, 19).ready[0].fit.within).toBe(true);
  });

  it("plans a week with at least as much chicken as beef and fish", () => {
    const leads = planMeals({ ...e, days: 4, servings: 1 }).meals.map(leadOf);
    expect(leads.filter((l) => l === "chicken").length).toBeGreaterThanOrEqual(2);
    expect(leads.filter((l) => l === "less").length).toBeLessThanOrEqual(1);
  });
});
