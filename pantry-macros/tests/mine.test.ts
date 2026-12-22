import { describe, expect, it } from "vitest";
import { FOOD_BY_ID, DEFAULT_STAPLES } from "../shared/foods";
import { minesFor, readIngredient, toRecipe, type MyRecipe } from "../shared/mine";
import { cuisinesOf } from "../shared/recipes";
import { COMMON_SPICES } from "../shared/spices";
import type { InventoryItem } from "../shared/types";

const target = { kcal: 800, protein: 65, carbs: 75, fat: 27 };
const ctx = (inventory: InventoryItem[] = []) => ({ inventory, staples: DEFAULT_STAPLES, spices: COMMON_SPICES, target, tolerance: 10 });
const has = (foodId: string, grams: number | null): InventoryItem => ({ id: foodId, foodId, name: FOOD_BY_ID[foodId].name, quantity: grams, unit: "g", grams, uncertain: false, source: "typed" });
const mine: MyRecipe = {
  id: "mine-1", title: "Mum's chicken rice", serves: 2, minutes: 35, meal: ["dinner"],
  ingredients: "400g chicken breast, diced\n150g basmati rice\n1 tbsp olive oil\n2 tsp ground cumin\n20g gochujang\nsalt",
  method: "1. Fry the chicken for 8 minutes.\n\n2) Simmer the rice for 10 to 12 mins.\nServe.",
};

describe("reading an ingredient line", () => {
  const cases: [string, string | null, number | null][] = [
    ["400g chicken breast, diced", "chicken-breast", 400],
    ["- 2 large eggs", "eggs", 100],
    ["1 kg potatoes", "potatoes", 1000],
    ["1 tbsp olive oil", "olive-oil", 13.5],
    ["1½ tsp honey", "honey", 10.5],
    ["1/2 red pepper", "red-pepper", 80],
    ["half a lemon", "lemon", 30],
    ["3 cloves of garlic", "garlic", 15],
    ["1 tin chopped tomatoes", "chopped-tomatoes", 400],
    ["2 x 400g tins chopped tomatoes", "chopped-tomatoes", 800],
    ["100ml semi skimmed milk", "milk-semi", 103],
    ["Chicken breast 300g", "chicken-breast", 300],
    ["30g parmesan (grated)", "parmesan", 30],
  ];
  it.each(cases)("%s", (line, foodId, grams) => {
    const i = readIngredient(line)!;
    expect(i.foodId).toBe(foodId);
    expect(i.grams).toBeCloseTo(grams!, 0);
    expect(i.problem).toBeUndefined();
  });
  it("counts cooked rice by its raw weight", () => {
    const i = readIngredient("250g cooked basmati rice")!;
    expect(i.grams).toBeCloseTo(250 / FOOD_BY_ID["basmati-rice"].cookedYield!, 0);
  });
  it("names a spice by the spoon, whichever way the line is written", () => {
    expect(readIngredient("2 tsp smoked paprika")).toMatchObject({ spice: "smoked-paprika", tsp: 2 });
    expect(readIngredient("pinch of chilli flakes")).toMatchObject({ spice: "chilli-flakes", tsp: 0.1 });
  });
  it("says what it could not count, and never guesses", () => {
    expect(readIngredient("20g gochujang")).toMatchObject({ foodId: null, name: "Gochujang", grams: 20, problem: "unknown" });
    expect(readIngredient("200g pasta sauce")).toMatchObject({ foodId: null, problem: "unknown" });
    expect(readIngredient("chicken breast")).toMatchObject({ foodId: "chicken-breast", grams: null, problem: "amount" });
    expect(readIngredient("   ")).toBeNull();
  });
});

describe("your own recipe", () => {
  it("becomes a recipe per serving, as written, not resized to the target", () => {
    const r = toRecipe(mine, ctx());
    expect(r.origin).toBe("mine");
    expect(r.ingredients.find((i) => i.foodId === "chicken-breast")!.grams).toBe(200);
    expect(r.ingredients.find((i) => i.foodId === "basmati-rice")!.grams).toBe(75);
    const sum = r.ingredients.reduce((a, i) => a + (i.per100g.protein * i.grams) / 100, 0);
    expect(r.perServing.protein).toBeCloseTo(sum, 5);
    expect(r.spices).toMatchObject([{ id: "cumin", tsp: 1 }]);
    expect(r.uncounted).toEqual(["Gochujang"]);
    expect(r.ingredients.find((i) => i.name === "Gochujang")!.grams).toBe(10); // still weighed, just not counted
  });
  it("splits the method into steps with timers and drops typed numbers", () => {
    expect(toRecipe(mine, ctx()).steps).toEqual([{ text: "Fry the chicken for 8 minutes.", minutes: 8 }, { text: "Simmer the rice for 10 to 12 mins.", minutes: 10 }, { text: "Serve." }]);
  });
  it("adds up a food written on two lines", () => {
    const r = toRecipe({ ...mine, serves: 1, ingredients: "10g butter\n15g butter" }, ctx());
    expect(r.ingredients).toHaveLength(1);
    expect(r.ingredients[0].grams).toBe(25);
  });
  it("lists what to buy against the pantry and staples", () => {
    const r = toRecipe(mine, ctx([has("chicken-breast", 500)]));
    expect(r.ingredients.find((i) => i.foodId === "chicken-breast")).toMatchObject({ fromInventory: true, extra: false });
    expect(r.extras).toEqual(["Rice", "Gochujang"]);
  });
  it("always joins the list, the ones you can make now first", () => {
    const buy = { ...mine, id: "mine-2", title: "Prawn thing", ingredients: "200g prawns" };
    const none = { ...mine, id: "mine-3", title: "Plain chicken", ingredients: "200g chicken breast" };
    expect(minesFor([mine, buy, none], ctx([has("chicken-breast", 500)])).map((r) => r.id)).toEqual(["mine-3", "mine-2", "mine-1"]);
  });
  it("comes first among the cuisines", () => {
    const other = { ...toRecipe(mine, ctx()), id: "x", cuisine: "Italian" };
    expect(cuisinesOf([other, other, toRecipe(mine, ctx())])[0]).toEqual({ cuisine: "Yours", count: 1 });
  });
  it("survives an empty form", () => {
    const r = toRecipe({ id: "m", title: "", serves: 0, minutes: 0, meal: [], ingredients: "", method: "" }, ctx());
    expect(r.perServing).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  });
});
