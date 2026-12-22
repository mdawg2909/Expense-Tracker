import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_STAPLES } from "../shared/foods";
import { perMealTarget, PRESET_ORDER, PRESETS, type PresetId } from "../shared/macros";
import { addToPantry } from "../shared/pantry";
import { enoughProtein, offer, proteinFloor, planMeals } from "../shared/plan";
import { quickMeals } from "../shared/quick";
import { parseLines } from "../shared/receipt";
import { suggestRecipes, TEMPLATES } from "../shared/recipes";
import { COMMON_SPICES } from "../shared/spices";
import { QUICK_TEMPLATES } from "../shared/templates/quick";

const shop = (f: string) => (f ? addToPantry([], parseLines(readFileSync(new URL(`../fixtures/${f}`, import.meta.url), "utf8")).items).inventory : []);
const base = (preset: PresetId, f = "") => ({ inventory: shop(f), staples: DEFAULT_STAPLES, spices: COMMON_SPICES, tolerance: 10, target: perMealTarget({ preset, mode: "day", meals: 3, tolerance: 10, values: PRESETS[preset].day }) });

describe("no dish that falls short on protein is offered", () => {
  for (const preset of PRESET_ORDER)
    for (const f of ["", "lidl-livetext.txt", "uk-receipt.txt"])
      it(`${preset}, ${f || "empty pantry"}`, () => {
        const e = base(preset, f);
        const floor = e.target.protein * 0.9 - 0.01;
        for (const hour of [8, 13, 19]) {
          const q = quickMeals(e, hour);
          const today = offer(suggestRecipes({ ...e, allowExtras: false }), suggestRecipes({ ...e, allowExtras: true, browse: true }), { hour, soon: [], recent: [], tolerance: 10 });
          expect(today.length).toBeGreaterThanOrEqual(5);
          const meal = hour === 8 ? "breakfast" : hour === 13 ? "lunch" : "dinner";
          for (const r of today) expect(r.meal, r.title).toContain(meal);
          for (const r of [...q.ready, ...q.fifteen, ...q.twenty, ...today]) expect(r.perServing.protein, r.title).toBeGreaterThanOrEqual(floor);
        }
        for (const r of planMeals({ ...e, days: 5, servings: 1 }).meals) expect(r.perServing.protein, r.title).toBeGreaterThanOrEqual(floor);
      });

  it("offers what you can cook before what needs a shop", () => {
    const e = base("high-protein", "uk-receipt.txt");
    expect(offer(suggestRecipes({ ...e, allowExtras: false }), [], { hour: 19, soon: [], recent: [], tolerance: 10 })[0].extras).toEqual([]);
  });

  it("goes by your own tolerance", () => {
    const r = suggestRecipes({ ...base("high-protein"), allowExtras: true, browse: true }).find((x) => x.fit.deltas.protein < -12 && x.fit.deltas.protein > -20)!;
    expect(enoughProtein(r, 10)).toBe(false);
    expect(enoughProtein(r, 20)).toBe(true);
  });
});

describe("when the day leaves more protein than a plate can hold", () => {
  const e = { ...base("high-protein"), target: { kcal: 1300, protein: 130, carbs: 100, fat: 40 } };
  it("60 g on one plate always counts, so there is still something to cook", () => {
    expect(proteinFloor(e.target, 10)).toBe(60);
    const q = quickMeals(e, 19);
    expect(q.fifteen.length + q.twenty.length).toBeGreaterThanOrEqual(10);
    expect(offer([], suggestRecipes({ ...e, allowExtras: true, browse: true }), { hour: 19, soon: [], recent: [], tolerance: 10 }).length).toBeGreaterThanOrEqual(5);
  });
  it("offers the most protein there is when nothing reaches it", () => {
    const t = { kcal: 350, protein: 60, carbs: 15, fat: 5 };
    const lib = suggestRecipes({ ...e, target: t, allowExtras: true, browse: true });
    expect(offer([], lib, { hour: 8, soon: [], recent: [], tolerance: 0 }).length).toBeGreaterThan(0);
  });
});

describe("the Lidl shop", () => {
  it("makes at least three quick dinners with enough protein and nothing to buy", () => {
    const { ready } = quickMeals(base("high-protein", "lidl-livetext.txt"), 19);
    expect(ready.map((r) => r.title).length, ready.map((r) => r.title).join(", ")).toBeGreaterThanOrEqual(3);
  });
});

describe("quick dishes that are high in protein", () => {
  it("fill the gap: 20 minutes or less, most of them 15, and enough protein", () => {
    expect(QUICK_TEMPLATES.length).toBeGreaterThanOrEqual(35);
    for (const t of QUICK_TEMPLATES) expect(t.minutes, t.id).toBeLessThanOrEqual(20);
    expect(QUICK_TEMPLATES.filter((t) => t.minutes <= 15).length).toBeGreaterThanOrEqual(28);
    const ids = new Set(QUICK_TEMPLATES.map((t) => t.id));
    const rs = suggestRecipes({ ...base("high-protein"), allowExtras: true, browse: true }).filter((r) => ids.has(r.id));
    expect(rs.length).toBe(QUICK_TEMPLATES.length);
    expect(rs.filter((r) => !enoughProtein(r, 10)).map((r) => `${r.title} ${Math.round(r.perServing.protein)} g`)).toEqual([]);
    expect(rs.filter((r) => r.fit.within).length).toBeGreaterThanOrEqual(Math.round(rs.length * 0.7));
    const { fifteen } = quickMeals(base("high-protein"), 19);
    expect(fifteen.filter((r) => r.meal?.includes("dinner")).length).toBeGreaterThanOrEqual(15);
    expect(quickMeals(base("high-protein"), 8).fifteen.filter((r) => r.meal?.includes("breakfast")).length).toBeGreaterThanOrEqual(6);
    const titles = TEMPLATES.map((t) => t.id);
    expect(new Set(titles).size).toBe(titles.length);
  });
});
