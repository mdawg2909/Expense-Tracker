import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FOODS } from "../shared/foods";
import { DEFAULT_TARGETS, PRESET_ORDER, withPreset } from "../shared/macros";
import { addToPantry } from "../shared/pantry";
import { isQuick, quickMeals } from "../shared/quick";
import { parseLines } from "../shared/receipt";
import { suggestRecipes } from "../shared/recipes";
import { hydrate } from "../src/store";

const staples = FOODS.filter((f) => f.staple).map((f) => f.id);
const target = { kcal: 800, protein: 67, carbs: 73, fat: 27 };
const browse = (inventory: Parameters<typeof suggestRecipes>[0]["inventory"]) => suggestRecipes({ inventory, staples, target, tolerance: 10, allowExtras: true, browse: true });
const shop = addToPantry([], parseLines(readFileSync(new URL("../fixtures/uk-receipt.txt", import.meta.url), "utf8")).items).inventory;

describe("quick meals", () => {
  it("are on the table in 20 minutes, with nothing left overnight", () => {
    const quick = browse([]).filter(isQuick);
    for (const r of quick) {
      expect(r.minutes, r.title).toBeLessThanOrEqual(20);
      expect(`${r.title} ${r.steps.map((s) => s.text).join(" ")}`, r.title).not.toMatch(/overnight|marinate for|\d+ hours?/i);
      expect(Math.max(0, ...r.steps.map((s) => s.minutes ?? 0)), r.title).toBeLessThanOrEqual(r.minutes);
    }
    expect(quick.filter((r) => r.meal?.includes("dinner")).length).toBeGreaterThanOrEqual(25);
    expect(quick.filter((r) => r.meal?.includes("lunch")).length).toBeGreaterThanOrEqual(45);
  });

  it("leads with what you can cook now, then 15 minutes, then 20", () => {
    const { ready, fifteen, twenty } = quickMeals({ inventory: shop, staples, target, tolerance: 10 }, 18);
    expect(ready.length).toBeGreaterThanOrEqual(3);
    for (const r of ready) expect(r.extras, r.title).toEqual([]);
    for (const r of [...fifteen, ...twenty]) expect(r.extras.length, r.title).toBeGreaterThan(0);
    for (const r of fifteen) expect(r.minutes, r.title).toBeLessThanOrEqual(15);
    for (const r of twenty) expect(r.minutes, r.title).toBeGreaterThan(15);
    const ids = [...ready, ...fifteen, ...twenty].map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("puts the meal it is time for first", () => {
    expect(quickMeals({ inventory: [], staples, target, tolerance: 10 }, 8).fifteen[0].meal).toContain("breakfast");
    expect(quickMeals({ inventory: [], staples, target, tolerance: 10 }, 19).twenty[0].meal).toContain("dinner");
  });
});

describe("low carb is gone", () => {
  it("is not offered, and anyone on it moves to the default with their own settings kept", () => {
    expect(PRESET_ORDER).not.toContain("low-carb");
    const old = { preset: "low-carb", mode: "meal", meals: 4, tolerance: 15, values: { kcal: 528, protein: 40, carbs: 20, fat: 32 } };
    const t = hydrate({ targets: old }).targets;
    expect(t).toEqual(withPreset({ ...DEFAULT_TARGETS, mode: "meal", meals: 4, tolerance: 15 }, "high-protein"));
    expect(t.values.protein).toBe(50);
    // numbers you typed yourself are never touched
    const mine = { ...old, preset: "custom" };
    expect(hydrate({ targets: mine }).targets).toEqual(mine);
  });
});
