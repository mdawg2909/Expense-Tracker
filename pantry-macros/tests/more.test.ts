/**
 * The second batch of everyday dishes (shared/templates/more.ts): enough of
 * them, each its own kind of dish, mostly chicken, little beef and fish, and
 * enough that land on target for every preset, low carb and cut included.
 */
import { describe, expect, it } from "vitest";
import { DEFAULT_STAPLES } from "../shared/foods";
import { perMealTarget, PRESETS, PRESET_ORDER, type PresetId } from "../shared/macros";
import { suggestRecipes, TEMPLATES } from "../shared/recipes";
import { COMMON_SPICES } from "../shared/spices";
import { MORE_TEMPLATES } from "../shared/templates/more";

const run = (preset: PresetId) =>
  suggestRecipes({
    inventory: [], staples: DEFAULT_STAPLES, spices: COMMON_SPICES, tolerance: 10, allowExtras: true, browse: true,
    target: perMealTarget({ preset, mode: "day", meals: 3, tolerance: 10, values: PRESETS[preset].day }),
  });

const ids = new Set(MORE_TEMPLATES.map((t) => t.id));
const NEW = (preset: PresetId) => run(preset).filter((r) => ids.has(r.id));
const BEEF_OR_FISH = ["beef-mince-5", "beef-mince-10", "salmon", "cod", "tuna-water", "prawns"];
const CHICKEN = ["chicken-breast", "chicken-thigh"];
/** The foods a recipe uses when browsing with nothing in: the first choice for every slot. */
const firstChoice = (t: (typeof TEMPLATES)[number]) => t.slots.map((s) => s.any[0]);
/** Foods from a small everyday shop: eggs, bread, pasta, rice, beans, tins, mince, cheese, carrots, onions. */
const SMALL_SHOP = new Set([
  "eggs", "white-bread", "wholemeal-bread", "pasta", "wholewheat-pasta", "basmati-rice", "baked-beans", "kidney-beans", "chickpeas", "lentils", "chopped-tomatoes",
  "tuna-water", "beef-mince-5", "beef-mince-10", "turkey-mince", "cheddar", "carrots", "red-onion", "potatoes", "peas", "sweetcorn", "ham", "milk-semi",
  "salt", "black-pepper", "olive-oil", "stock-cube", "spices", "garlic", "butter", "tomatoes", "tortilla-wraps", "greek-yogurt-0",
]);

describe("the new dishes", () => {
  it("are at least 60, each its own family, and unique across the whole library", () => {
    expect(MORE_TEMPLATES.length).toBeGreaterThanOrEqual(60);
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    for (const t of MORE_TEMPLATES) expect(t.id, t.id).not.toContain(".");
    const titles = run("high-protein").map((r) => r.title.toLowerCase());
    expect(new Set(titles).size).toBe(titles.length);
    expect(titles.length).toBe(TEMPLATES.length);
  });

  it("keep beef and fish to 8 at most", () => {
    const some = MORE_TEMPLATES.filter((t) => firstChoice(t).some((id) => BEEF_OR_FISH.includes(id)));
    expect(some.map((t) => t.id).length).toBeLessThanOrEqual(8);
  });

  it("are mostly chicken: 40% to 60%", () => {
    const share = MORE_TEMPLATES.filter((t) => firstChoice(t).some((id) => CHICKEN.includes(id))).length / MORE_TEMPLATES.length;
    expect(share).toBeGreaterThanOrEqual(0.4);
    expect(share).toBeLessThanOrEqual(0.6);
  });

  it("cover breakfast, lunch and a small everyday shop", () => {
    expect(MORE_TEMPLATES.filter((t) => t.meal.includes("breakfast") || t.meal.includes("lunch")).length).toBeGreaterThanOrEqual(12);
    const small = MORE_TEMPLATES.filter((t) => t.slots.filter((s) => !s.optional).every((s) => s.any.some((id) => SMALL_SHOP.has(id))));
    expect(small.length).toBeGreaterThanOrEqual(12);
  });

  it("are quick where they say so: some in 15 minutes or less", () => {
    expect(MORE_TEMPLATES.filter((t) => t.minutes <= 15).length).toBeGreaterThanOrEqual(4);
  });

  it("spread over the thin cuisines", () => {
    for (const c of ["Greek-style", "Spanish-style", "Middle Eastern", "North African-style", "Caribbean-style", "French-style", "Portuguese-style"])
      expect(MORE_TEMPLATES.filter((t) => t.cuisine === c).length, c).toBeGreaterThanOrEqual(3);
  });
});

describe("how many of the new dishes land on target with nothing in the pantry", () => {
  const MIN: Record<PresetId, number> = { cut: 10, "lean-bulk": 5, maintenance: 12, "high-protein": 15, "low-carb": 12 };
  for (const preset of PRESET_ORDER)
    it(`${preset}: at least ${MIN[preset]}`, () => {
      const hits = NEW(preset).filter((r) => r.fit.within);
      expect(hits.map((r) => r.title).length, hits.map((r) => r.id).join(" ")).toBeGreaterThanOrEqual(MIN[preset]);
    });
});
