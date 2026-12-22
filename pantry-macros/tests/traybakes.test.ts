/** Set-and-forget traybakes: everything on the tray at once, one timer, enough for several dinners. */
import { describe, expect, it } from "vitest";
import { DEFAULT_STAPLES } from "../shared/foods";
import { perMealTarget, PRESETS, PRESET_ORDER, type PresetId } from "../shared/macros";
import { enoughProtein } from "../shared/plan";
import { parseLines } from "../shared/receipt";
import { suggestRecipes, TEMPLATES } from "../shared/recipes";
import { COMMON_SPICES } from "../shared/spices";
import { batchServings, isSetForget, isTraybake, traybakes } from "../shared/traybakes";

const target = (preset: PresetId) => perMealTarget({ preset, mode: "day", meals: 3, tolerance: 10, values: PRESETS[preset].day });
const engine = (preset: PresetId, list = "") => ({ inventory: list ? parseLines(list, "typed").items : [], staples: DEFAULT_STAPLES, spices: COMMON_SPICES, target: target(preset), tolerance: 10 });
const all = (preset: PresetId = "high-protein") => suggestRecipes({ ...engine(preset), allowExtras: true, browse: true }).filter(isSetForget);

describe("set-and-forget traybakes", () => {
  it("are at least 12, all chicken thigh fillets, over at least 6 cuisines", () => {
    const rs = all();
    expect(rs.length).toBeGreaterThanOrEqual(12);
    for (const r of rs) expect(r.ingredients[0].foodId, r.title).toBe("chicken-thigh");
    expect(new Set(rs.map((r) => r.cuisine)).size).toBeGreaterThanOrEqual(6);
  });

  it("have exactly one timer, and nothing to add, turn or stir while it runs", () => {
    for (const r of all()) {
      expect(r.steps.filter((s) => s.minutes).length, r.title).toBe(1);
      const roast = r.steps.findIndex((s) => s.minutes);
      expect(r.steps[roast].minutes, r.title).toBeGreaterThanOrEqual(30);
      expect(r.steps[roast].text, r.title).toMatch(/no pink/);
      expect(r.steps[roast].text, r.title).not.toMatch(/\b(halfway|half way|then add|turning)\b/i);
      expect(r.steps.slice(roast + 1).map((s) => s.text).join(" "), r.title).not.toMatch(/\b(fry|simmer|boil|oven)\b/i);
    }
  });

  it("each have their own seasoning", () => {
    const blends = all().map((r) => `${(r.spices ?? []).map((s) => s.id).sort().join("+")}|${r.ingredients.slice(4).map((i) => i.foodId).sort().join("+")}`);
    expect(new Set(blends).size).toBe(blends.length);
    // the main spice is measured, not lost in a long list
    for (const r of all()) expect(r.spices?.length ?? 0, r.title).toBeGreaterThan(0);
  });

  for (const preset of PRESET_ORDER)
    it(`have enough protein for ${preset}`, () => {
      for (const r of all(preset)) expect(enoughProtein(r, 10), `${r.title}: ${Math.round(r.perServing.protein)} g`).toBe(true);
    });

  it("land on the high protein target, most of them", () => {
    expect(all().filter((r) => r.fit.within).length).toBeGreaterThanOrEqual(9);
  });
});

describe("the traybake view", () => {
  it("leads with set and forget, and keeps the ones that need you back apart", () => {
    const { forget, later } = traybakes(engine("high-protein"));
    expect(forget.length).toBeGreaterThanOrEqual(12);
    expect(later.length).toBeGreaterThanOrEqual(8);
    for (const r of forget) expect(isSetForget(r)).toBe(true);
    for (const r of later) expect(isTraybake(r) && !isSetForget(r)).toBe(true);
  });

  it("puts the shortest shop first", () => {
    const { forget } = traybakes(engine("high-protein", "chicken thighs 1kg, potatoes 2kg, carrots 1kg, onions 1kg, garlic"));
    const buys = forget.filter((r) => r.fit.within).map((r) => r.extras.length);
    expect(buys).toEqual([...buys].sort((a, b) => a - b));
    expect(buys[0]).toBeLessThanOrEqual(1);
  });

  it("cooks tonight plus the two days it keeps in the fridge", () => {
    expect(batchServings(1)).toBe(3);
    expect(batchServings(2)).toBe(6);
    expect(batchServings(4)).toBe(8); // the most a recipe goes to
  });
});
