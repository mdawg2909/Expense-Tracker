import { describe, expect, it } from "vitest";
import { DEFAULT_STAPLES } from "../shared/foods";
import { suggestRecipes } from "../shared/recipes";
import { nameSpices, parseBlend, SPICES, spoons } from "../shared/spices";
import { parseLines } from "../shared/receipt";
import type { Recipe } from "../shared/types";

const target = { kcal: 800, protein: 67, carbs: 73, fat: 27 };
const every = (spices?: string[]) => suggestRecipes({ inventory: [], staples: DEFAULT_STAPLES, target, tolerance: 10, allowExtras: true, browse: true, spices });
const ALL = every();
const usesSpice = (r: Recipe) => r.ingredients.some((i) => i.foodId === "spices");

describe("every recipe says which spices", () => {
  it("names each spice with an amount", () => {
    const spiced = ALL.filter(usesSpice);
    expect(spiced.length).toBeGreaterThan(100);
    for (const r of spiced) {
      expect(r.spices?.length, r.id).toBeGreaterThan(0);
      for (const s of r.spices!) {
        expect(SPICES.some((x) => x.id === s.id), r.id).toBe(true);
        expect(s.tsp, r.id).toBeGreaterThan(0);
        expect(s.tsp, `${r.id} ${s.id}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it("never says only 'spices' in a method: the names follow every time", () => {
    for (const r of ALL) for (const s of r.steps) expect(s.text.replace(/\bspices \([^)]+\)/g, ""), r.id).not.toMatch(/\bspices\b/i);
  });

  it("lists every spice the method names", () => {
    for (const r of ALL.filter(usesSpice)) {
      const text = r.steps.map((s) => s.text).join(" ").toLowerCase();
      for (const s of r.spices!) expect(text, r.id).toContain(s.name.toLowerCase());
    }
  });
});

describe("blends", () => {
  it("reads names, pinches and alternatives", () => {
    expect(parseBlend("ground cumin, smoked paprika and a pinch of cayenne").map((s) => s.id)).toEqual(["cumin", "smoked-paprika", "cayenne"]);
    expect(parseBlend("dried oregano and thyme, or mixed herbs").map((s) => s.id)).toEqual(["oregano", "thyme"]);
    expect(parseBlend("dried oregano and thyme, or mixed herbs", new Set(["mixed-herbs"])).map((s) => s.id)).toEqual(["mixed-herbs"]);
    expect(parseBlend("cumin, turmeric and chilli").map((s) => s.id)).toEqual(["cumin", "turmeric", "chilli-powder"]);
  });

  it("writes spoon amounts a cook uses, and scales them", () => {
    expect(spoons(0.1)).toBe("a pinch");
    expect(spoons(0.5)).toBe("½ tsp");
    expect(spoons(1.25)).toBe("1¼ tsp");
    expect(spoons(3)).toBe("1 tbsp");
    expect(spoons(4.5)).toBe("1½ tbsp");
  });

  it("names the spices of a recipe saved before spices were named", () => {
    const now = ALL.find((r) => r.id === "rice-bowl.cajun")!;
    const old: Recipe = { ...now, spices: undefined, steps: [{ text: "Toss with half the spices." }, { text: "Stir in the rest of the spices (smoked paprika and dried oregano)." }] };
    const fixed = nameSpices(old);
    expect(fixed.steps[0].text).toBe("Toss with half the spices (smoked paprika and dried oregano).");
    expect(fixed.spices!.map((s) => s.name)).toEqual(["Smoked paprika", "Dried oregano"]);
  });
});

describe("the spice rack", () => {
  it("asks you to buy a spice you do not have", () => {
    const r = every(["smoked-paprika"]).find((x) => x.id === "rice-bowl.cajun")!;
    expect(r.extras).toEqual(expect.arrayContaining(["Dried oregano", "Ground cumin"]));
    expect(r.extras).not.toContain("Smoked paprika");
    // a pinch is not worth a trip: it is left out of the list and the method
    expect(r.extras).not.toContain("Cayenne pepper");
    expect(r.steps.map((s) => s.text).join(" ")).not.toMatch(/cayenne/i);
  });

  it("offers no recipe from the pantry that needs a spice you lack", () => {
    const inventory = parseLines("chicken breast 1kg, rice 1kg, broccoli 500g, lemon, onions 1kg, greek yoghurt 500g", "typed").items;
    const list = (spices?: string[]) => suggestRecipes({ inventory, staples: DEFAULT_STAPLES, target, tolerance: 10, allowExtras: false, spices });
    expect(list().some((r) => r.id === "rice-bowl.cajun")).toBe(true);
    const none = list([]);
    expect(none.length).toBeGreaterThan(0);
    for (const r of none) expect(r.spices ?? [], r.id).toEqual([]);
  });

  it("knows a spice on a receipt by its own name", () => {
    const { items } = parseLines("LIDL\nSMOKED PAPRIKA   0.79 A\nGROUND CUMIN 40G  0.79 A\nRICE 1KG  0.65 A\nTOTAL  2.23");
    expect(items.map((i) => i.name)).toEqual(["Smoked paprika", "Ground cumin", "Rice"]);
    expect(items.every((i) => !i.uncertain)).toBe(true);
  });
});
