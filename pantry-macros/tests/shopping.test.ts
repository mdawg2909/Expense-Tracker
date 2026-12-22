import { describe, expect, it } from "vitest";
import { householdAmount } from "../shared/measure";
import { takeOut } from "../shared/pantry";
import { addLines, bought, buyAmount, listText, typedLine } from "../shared/shopping";
import type { InventoryItem, Recipe } from "../shared/types";

const line = (foodId: string, name: string, grams: number, recipe: string) => ({ foodId, name, grams, recipe });

describe("shopping list", () => {
  it("adds the same food from two recipes into one line", () => {
    const one = addLines([], [line("couscous", "Couscous", 75, "Cajun bowl")]);
    const two = addLines(one, [line("couscous", "Couscous", 80, "Harissa bowl")]);
    expect(two).toHaveLength(1);
    expect(two[0]).toMatchObject({ grams: 155, recipes: ["Cajun bowl", "Harissa bowl"] });
  });

  it("does not add to a line already in the basket", () => {
    const done = addLines([], [line("lime", "Limes", 10, "A")]).map((i) => ({ ...i, done: true }));
    expect(addLines(done, [line("lime", "Limes", 10, "B")])).toHaveLength(2);
  });

  it("asks for whole limes, spoons of nothing, and grams of rice", () => {
    expect(buyAmount({ foodId: "lime", grams: 60 })).toBe("2 limes");
    expect(buyAmount({ foodId: "basmati-rice", grams: 150 })).toBe("150 g");
    expect(buyAmount({ foodId: "white-bread", grams: 80 })).toBe("1 loaf");
    expect(buyAmount({ foodId: "spices", grams: 1 })).toBe("1 jar");
  });

  it("buys bread by the loaf, even where recipes count slices", () => {
    expect(buyAmount({ foodId: "wholemeal-bread", grams: 80 })).toBe("1 loaf");
    const { items } = bought(addLines([], [line("wholemeal-bread", "Wholemeal bread", 80, "A")]));
    expect(items[0]).toMatchObject({ quantity: 20, unit: "each", grams: 800 }); // slices
  });

  it("keeps the weight of a food it does not know", () => {
    expect(buyAmount({ grams: 20 })).toBe("20 g");
  });

  it("shares names with amounts, and only what is left to buy", () => {
    const list = addLines([], [line("lime", "Limes", 60, "A"), line("basmati-rice", "Rice", 150, "A")]);
    list[1].done = true;
    expect(listText([...list, { id: "x", name: "Kitchen roll", done: false }])).toBe("- Limes, 2 limes\n- Kitchen roll");
  });

  it("puts what you bought in the pantry, in the packs shops sell", () => {
    const list = addLines([], [line("basmati-rice", "Rice", 150, "A"), line("lime", "Limes", 60, "A"), line("salmon", "Salmon fillets", 140, "A")]);
    const { items } = bought([...list, { id: "x", name: "Kitchen roll", done: false }]);
    expect(items.map((i) => [i.foodId, i.quantity, i.unit, i.grams])).toEqual([["basmati-rice", 1000, "g", 1000], ["lime", 2, "each", 90], ["salmon", 140, "g", 140]]);
  });

  it("puts a bought spice on the rack, not in the pantry", () => {
    const list = addLines([], [{ foodId: "spices", spice: "allspice", name: "Allspice", grams: 1, recipe: "Jerk chicken" }]);
    expect(bought(list)).toEqual({ items: [], spices: ["allspice"] });
  });

  it("reads a typed line as food with an amount", () => {
    expect(typedLine("chicken breast 500g")).toMatchObject({ foodId: "chicken-breast", name: "Chicken breast", grams: 500 });
    expect(typedLine("kitchen roll")).toMatchObject({ name: "kitchen roll" });
    expect(typedLine("kitchen roll").foodId).toBeUndefined();
  });
});

describe("cooking uses food up", () => {
  const item = (foodId: string, quantity: number, unit: InventoryItem["unit"], grams: number | null): InventoryItem => ({ id: foodId, foodId, name: foodId, quantity, unit, grams, uncertain: false, source: "typed" });
  const recipe = { ingredients: [{ foodId: "chicken-breast", grams: 200 }, { foodId: "eggs", grams: 100 }, { foodId: "olive-oil", grams: 10 }] } as Recipe;

  it("takes the amounts off and removes what is finished", () => {
    const out = takeOut([item("chicken-breast", 1000, "g", 1000), item("eggs", 6, "each", 300), item("lime", 1, "each", 45)], recipe, 2);
    expect(out.map((i) => [i.foodId, i.quantity, i.grams])).toEqual([["chicken-breast", 600, 600], ["eggs", 2, 100], ["lime", 1, 45]]);
    expect(takeOut([item("chicken-breast", 200, "g", 200)], recipe, 1)).toEqual([]);
  });

  it("spreads over two entries of the same food and leaves unknown amounts alone", () => {
    const out = takeOut([item("chicken-breast", 150, "g", 150), { ...item("chicken-breast", 300, "ml", 300), id: "b" }], recipe, 1);
    expect(out.map((i) => i.grams)).toEqual([250]);
    const unknown = { ...item("chicken-breast", 1, "each", null) };
    expect(takeOut([unknown], recipe, 1)).toEqual([unknown]);
  });
});

describe("kitchen amounts beside the grams", () => {
  it("gives eggs, spoons and slices", () => {
    expect(householdAmount("eggs", 100)).toBe("2 eggs");
    expect(householdAmount("olive-oil", 9)).toBe("2 tsp");
    expect(householdAmount("wholemeal-bread", 80)).toBe("2 slices");
    expect(householdAmount("white-bread", 80)).toBe("2 slices");
    expect(householdAmount("red-onion", 75)).toBe("½ onion");
    expect(householdAmount("salt", 1)).toBe("a pinch");
    expect(householdAmount("chicken-breast", 200)).toBeNull();
  });
});
