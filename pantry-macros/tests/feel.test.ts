/** "What I'm feeling": filters that work in every list, and picking your own week from them. */
import { describe, expect, it } from "vitest";
import { felt, goalsFor, goalTarget, GOALS, NO_FEEL, tagsFor, type Feel } from "../shared/feel";
import { DEFAULT_STAPLES } from "../shared/foods";
import { atwater, perMealTarget, PRESETS, PRESET_ORDER } from "../shared/macros";
import { dinnersFor, planMeals } from "../shared/plan";
import { suggestRecipes } from "../shared/recipes";
import { COMMON_SPICES } from "../shared/spices";
import { traybakes } from "../shared/traybakes";
import type { Recipe } from "../shared/types";

const usual = { kcal: 800, protein: 66, carbs: 73, fat: 27 };
const engine = (target = usual) => ({ inventory: [], staples: DEFAULT_STAPLES, spices: COMMON_SPICES, target, tolerance: 10 });
const feel = (f: Partial<Feel>): Feel => ({ ...NO_FEEL, ...f });
const bakes = (f: Feel, target = usual) => {
  const t = traybakes(engine(goalTarget(target, f.goal)));
  return felt([...t.forget, ...t.later], f, 10);
};
const mean = (rs: Recipe[], k: "kcal" | "protein" | "carbs") => rs.reduce((a, r) => a + r.perServing[k], 0) / rs.length;

describe("a goal resizes the plates, for now", () => {
  it("always adds up, and moves the number it names", () => {
    for (const id of PRESET_ORDER) {
      const t = perMealTarget({ preset: id, mode: "day", meals: 3, tolerance: 10, values: PRESETS[id].day });
      expect(goalTarget(t, null)).toBe(t);
      for (const g of GOALS) {
        const x = goalTarget(t, g.id);
        expect(Math.abs(atwater(x) - x.kcal), `${id} ${g.id}`).toBeLessThan(1);
        expect(Math.min(x.protein, x.carbs, x.fat)).toBeGreaterThan(5);
        if (g.id === "protein") expect(x.protein).toBeGreaterThan(t.protein * 1.05);
        if (g.id === "lighter") expect([x.kcal < t.kcal * 0.85, x.protein]).toEqual([true, t.protein]);
        if (g.id === "carbs") expect(x.carbs).toBeGreaterThan(t.carbs);
        if (g.id === "low-carb") expect(x.carbs).toBeLessThan(t.carbs);
      }
    }
  });

  it("finds traybakes with more protein than usual, not the same ones again", () => {
    const more = bakes(feel({ goal: "protein" }));
    expect(more.length).toBeGreaterThanOrEqual(5);
    expect(mean(more, "protein")).toBeGreaterThan(mean(bakes(NO_FEEL), "protein") + 5);
  });

  it("finds traybakes for the other goals too", () => {
    const plain = bakes(NO_FEEL);
    for (const goal of ["lighter", "carbs", "low-carb"] as const) expect(bakes(feel({ goal })).length, goal).toBeGreaterThanOrEqual(5);
    expect(mean(bakes(feel({ goal: "lighter" })), "kcal")).toBeLessThan(mean(plain, "kcal") * 0.9);
    expect(mean(bakes(feel({ goal: "low-carb" })), "carbs")).toBeLessThan(mean(plain, "carbs") * 0.85);
  });
});

describe("tastes narrow a list", () => {
  const all = suggestRecipes({ ...engine(), allowExtras: true, browse: true });
  const ids = (r: Recipe) => r.ingredients.map((i) => i.foodId);

  it("adds up across kinds, and widens within one", () => {
    const rice = felt(all, feel({ tags: ["rice"] }), 10);
    const either = felt(all, feel({ tags: ["rice", "pasta"] }), 10);
    const spicyRice = felt(all, feel({ tags: ["rice", "spicy"] }), 10);
    expect(rice.length).toBeGreaterThan(5);
    expect(either.length).toBeGreaterThan(rice.length);
    expect(spicyRice.length).toBeGreaterThan(0);
    expect(spicyRice.length).toBeLessThan(rice.length);
    for (const r of rice) expect(ids(r), r.title).toContain("basmati-rice");
  });

  it("calls a dish meat-free only when it has no meat or fish", () => {
    const rs = felt(all, feel({ tags: ["meat-free"] }), 10);
    expect(rs.length).toBeGreaterThan(5);
    for (const r of rs) expect(ids(r).filter((i) => /chicken|beef|turkey|ham|salmon|cod|tuna|prawn/.test(i ?? "")), r.title).toEqual([]);
  });

  it("offers only choices that change this list, and keeps the ones already on", () => {
    const list = bakes(NO_FEEL);
    const offered = tagsFor(list, NO_FEEL, 10).map((t) => t.id);
    expect(offered).toContain("spicy");
    expect(offered).toContain("cheesy");
    expect(offered).not.toContain("chicken"); // they all are
    expect(offered).not.toContain("beef");
    expect(tagsFor(list, feel({ tags: ["beef"] }), 10).map((t) => t.id)).toContain("beef");
    for (const id of offered) {
      const n = felt(list, feel({ tags: [id] }), 10).length;
      expect(n > 0 && n < list.length, id).toBe(true);
    }
  });
});

describe("picking the week yourself", () => {
  const list = dinnersFor(engine(), []);

  it("offers every dinner with enough protein, once, on target first", () => {
    expect(list.length).toBeGreaterThan(80);
    expect(new Set(list.map((r) => r.id)).size).toBe(list.length);
    expect(list.every((r) => !r.meal || r.meal.includes("dinner"))).toBe(true);
    const off = list.findIndex((r) => !r.fit.within);
    expect(list.slice(off).some((r) => r.fit.within)).toBe(false);
  });

  it("plans exactly what you picked, in order, and buys for it", () => {
    const mine = [list[7], list[2], list[20]];
    const p = planMeals({ ...engine(), days: 3, servings: 2, keep: mine });
    expect(p.meals).toEqual(mine);
    for (const r of mine) for (const i of r.ingredients.filter((x) => !x.staple && x.foodId)) expect(p.buy.some((l) => l.foodId === i.foodId), i.name).toBe(true);
  });

  it("fills the rest around your picks without repeating them", () => {
    const mine = [list[7], list[2]];
    const p = planMeals({ ...engine(), days: 4, servings: 2, keep: [...mine, null, null] });
    expect(p.meals.slice(0, 2)).toEqual(mine);
    expect(new Set(p.meals.map((r) => r.id)).size).toBe(4);
  });
});

describe("after the peer review", () => {
  const plate = (kcal: number, p: number, f: number) => ({ kcal, protein: (p * kcal) / 4, fat: (f * kcal) / 9, carbs: ((1 - p - f) * kcal) / 4 });

  it("never leans a plate past the limits targets have", () => {
    for (const [p, f] of [[0.45, 0.2], [0.45, 0.5], [0.4, 0.25], [0.1, 0.3], [0.3, 0.65], [0.3, 0.2], [0.1, 0.2], [0.25, 0.7]])
      for (const g of GOALS) {
        const x = goalTarget(plate(800, p, f), g.id);
        const why = `${p}/${f} ${g.id}`;
        expect((x.protein * 4) / x.kcal, why).toBeLessThanOrEqual(0.4501);
        expect((x.fat * 9) / x.kcal, why).toBeGreaterThanOrEqual(0.1999);
        expect((x.fat * 9) / x.kcal, why).toBeLessThanOrEqual(0.7001);
        expect((x.carbs * 4) / x.kcal, why).toBeGreaterThanOrEqual(0.0499);
        expect(x.protein, why).toBeGreaterThanOrEqual(plate(800, p, f).protein - 0.01);
        expect(Math.abs(atwater(x) - x.kcal), why).toBeLessThan(1);
      }
  });

  it("offers only goals that would change your plate", () => {
    const ids = (t: typeof usual) => goalsFor(t).map((g) => g.id);
    expect(ids(usual)).toEqual(["protein", "lighter", "carbs", "low-carb"]);
    expect(ids(plate(800, 0.45, 0.2))).not.toContain("protein"); // no more to give
    expect(ids(plate(800, 0.45, 0.2))).not.toContain("lighter");
    expect(ids(plate(800, 0.3, 0.2))).not.toContain("carbs");
    expect(ids(plate(800, 0.3, 0.65))).not.toContain("low-carb");
  });

  it("does not turn a low protein target into a huge one", () => {
    expect(goalTarget(plate(800, 0.1, 0.3), "protein").protein).toBeLessThanOrEqual(33);
  });
});
