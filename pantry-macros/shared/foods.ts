/**
 * Bundled nutrition reference, per 100 g edible portion.
 *
 * Values are transcribed from USDA FoodData Central (SR Legacy / Foundation
 * descriptions given in `usda`). The server replaces them with a live FDC
 * lookup when FDC_API_KEY is set, and falls back to Open Food Facts for
 * branded/packaged items. Every figure shown in the app is labelled an
 * estimate: brands, cuts and cooking change the real numbers.
 */
export type Macros = { kcal: number; protein: number; carbs: number; fat: number };

export type FoodRole = "protein" | "carb" | "veg" | "fruit" | "dairy" | "fat" | "flavour";

export interface Food {
  id: string;
  name: string;
  usda: string; // FDC description the values come from
  per100g: Macros;
  role: FoodRole;
  aliases: string[]; // lowercase words/phrases that identify it in a cleaned line
  unitGrams?: number; // weight of one "each" (egg, banana, onion)
  unitName?: string;
  staple?: boolean; // offered as always-available by default
}

const f = (
  id: string,
  name: string,
  usda: string,
  [kcal, protein, carbs, fat]: [number, number, number, number],
  role: FoodRole,
  aliases: string[],
  extra: Partial<Food> = {},
): Food => ({ id, name, usda, per100g: { kcal, protein, carbs, fat }, role, aliases, ...extra });

export const FOODS: Food[] = [
  // Proteins
  f("chicken-breast", "Chicken breast", "Chicken, broilers or fryers, breast, meat only, raw", [120, 22.5, 0, 2.6], "protein", ["chicken breast", "chicken fillet", "chicken breast fillet"]),
  f("chicken-thigh", "Chicken thighs", "Chicken, broilers or fryers, thigh, meat only, raw", [121, 19.7, 0, 4.1], "protein", ["chicken thigh"]),
  f("beef-mince-5", "Lean beef mince 5%", "Beef, ground, 95% lean meat / 5% fat, raw", [137, 21.4, 0, 5.0], "protein", ["beef mince", "lean beef mince", "minced beef", "ground beef"]),
  f("turkey-mince", "Turkey mince", "Turkey, ground, 93% lean, 7% fat, raw", [150, 18.7, 0, 8.3], "protein", ["turkey mince", "ground turkey"]),
  f("salmon", "Salmon fillets", "Fish, salmon, Atlantic, farmed, raw", [208, 20.4, 0, 13.4], "protein", ["salmon"]),
  f("cod", "Cod fillets", "Fish, cod, Atlantic, raw", [82, 17.8, 0, 0.7], "protein", ["cod"]),
  f("tuna-water", "Tuna in spring water", "Fish, tuna, light, canned in water, drained solids", [116, 25.5, 0, 0.8], "protein", ["tuna"]),
  f("eggs", "Eggs", "Egg, whole, raw, fresh", [143, 12.6, 0.7, 9.5], "protein", ["eggs", "egg"], { unitGrams: 50, unitName: "egg" }),
  f("tofu", "Firm tofu", "Tofu, raw, firm, prepared with calcium sulfate", [144, 17.3, 2.8, 8.7], "protein", ["tofu"]),
  f("prawns", "King prawns", "Crustaceans, shrimp, raw", [85, 20.1, 0, 0.5], "protein", ["prawns", "king prawns", "shrimp"]),
  f("chickpeas", "Chickpeas", "Chickpeas, mature seeds, cooked, boiled, without salt", [164, 8.9, 27.4, 2.6], "carb", ["chickpeas", "chick peas"]),
  f("kidney-beans", "Red kidney beans", "Beans, kidney, red, mature seeds, cooked, boiled, without salt", [127, 8.7, 22.8, 0.5], "carb", ["kidney beans", "red kidney beans"]),
  f("lentils", "Red lentils", "Lentils, mature seeds, raw", [352, 24.6, 63.4, 1.1], "carb", ["lentils", "red lentils"]),

  // Dairy
  f("greek-yogurt-0", "0% Greek-style yoghurt", "Yogurt, Greek, plain, nonfat", [59, 10.2, 3.6, 0.4], "dairy", ["greek yoghurt", "greek yogurt", "greek style yoghurt", "greek style yogurt", "yoghurt", "yogurt"]),
  f("milk-semi", "Semi-skimmed milk", "Milk, reduced fat, fluid, 2% milkfat", [50, 3.3, 4.8, 2.0], "dairy", ["semi skimmed milk", "milk"], { unitGrams: 1030, unitName: "litre" }),
  f("cheddar", "Mature cheddar", "Cheese, cheddar", [403, 24.9, 1.3, 33.1], "dairy", ["cheddar", "mature cheddar"]),
  f("cottage-cheese", "Cottage cheese", "Cheese, cottage, lowfat, 2% milkfat", [81, 10.5, 4.8, 2.3], "dairy", ["cottage cheese"]),
  f("feta", "Feta", "Cheese, feta", [264, 14.2, 4.1, 21.3], "dairy", ["feta"]),

  // Carbs
  f("basmati-rice", "Basmati rice", "Rice, white, long-grain, regular, raw, unenriched", [365, 7.1, 80.0, 0.7], "carb", ["basmati rice", "basmati", "rice", "long grain rice"]),
  f("oats", "Rolled oats", "Oats, whole grain, rolled, old fashioned", [379, 13.2, 67.7, 6.5], "carb", ["rolled oats", "porridge oats", "oats"]),
  f("wholewheat-pasta", "Wholewheat pasta", "Pasta, whole-wheat, dry", [348, 14.6, 75.0, 1.4], "carb", ["wholewheat pasta", "whole wheat pasta", "wholewheat penne", "wholewheat fusilli"]),
  f("pasta", "Pasta", "Pasta, dry, enriched", [371, 13.0, 74.7, 1.5], "carb", ["pasta", "penne", "fusilli", "spaghetti"]),
  f("sweet-potato", "Sweet potatoes", "Sweet potato, raw, unprepared", [86, 1.6, 20.1, 0.1], "carb", ["sweet potatoes", "sweet potato"], { unitGrams: 200, unitName: "potato" }),
  f("potatoes", "Potatoes", "Potatoes, flesh and skin, raw", [77, 2.1, 17.5, 0.1], "carb", ["potatoes", "baking potatoes", "maris piper"], { unitGrams: 200, unitName: "potato" }),
  f("wholemeal-bread", "Wholemeal bread", "Bread, whole-wheat, commercially prepared", [252, 12.5, 42.7, 3.5], "carb", ["wholemeal bread", "wholemeal loaf", "brown bread", "bread"], { unitGrams: 40, unitName: "slice" }),
  f("tortilla-wraps", "Tortilla wraps", "Tortillas, ready-to-bake or -fry, flour", [306, 8.2, 50.4, 8.0], "carb", ["tortilla wraps", "wraps", "tortillas"], { unitGrams: 62, unitName: "wrap" }),
  f("couscous", "Couscous", "Couscous, dry", [376, 12.8, 77.4, 0.6], "carb", ["couscous"]),
  f("quinoa", "Quinoa", "Quinoa, uncooked", [368, 14.1, 64.2, 6.1], "carb", ["quinoa"]),

  // Veg
  f("broccoli", "Broccoli", "Broccoli, raw", [34, 2.8, 6.6, 0.4], "veg", ["broccoli", "tenderstem"]),
  f("spinach", "Spinach", "Spinach, raw", [23, 2.9, 3.6, 0.4], "veg", ["spinach", "baby spinach"]),
  f("red-onion", "Red onions", "Onions, raw", [40, 1.1, 9.3, 0.1], "veg", ["red onions", "red onion", "onions", "onion", "brown onions"], { unitGrams: 150, unitName: "onion" }),
  f("chopped-tomatoes", "Chopped tomatoes", "Tomatoes, red, ripe, canned, packed in tomato juice", [16, 0.8, 3.5, 0.3], "veg", ["chopped tomatoes", "tinned tomatoes", "plum tomatoes"]),
  f("peas", "Frozen peas", "Peas, green, frozen, unprepared", [77, 5.2, 13.6, 0.4], "veg", ["garden peas", "peas", "petits pois"]),
  f("red-pepper", "Red peppers", "Peppers, sweet, red, raw", [31, 1.0, 6.0, 0.3], "veg", ["red peppers", "red pepper", "peppers", "pepper"], { unitGrams: 160, unitName: "pepper" }),
  f("carrots", "Carrots", "Carrots, raw", [41, 0.9, 9.6, 0.2], "veg", ["carrots", "carrot"], { unitGrams: 70, unitName: "carrot" }),
  f("mushrooms", "Mushrooms", "Mushrooms, white, raw", [22, 3.1, 3.3, 0.3], "veg", ["mushrooms", "chestnut mushrooms"]),
  f("tomatoes", "Tomatoes", "Tomatoes, red, ripe, raw", [18, 0.9, 3.9, 0.2], "veg", ["cherry tomatoes", "tomatoes", "vine tomatoes"]),
  f("courgette", "Courgettes", "Squash, summer, zucchini, includes skin, raw", [17, 1.2, 3.1, 0.3], "veg", ["courgettes", "courgette"], { unitGrams: 200, unitName: "courgette" }),
  f("garlic", "Garlic", "Garlic, raw", [149, 6.4, 33.1, 0.5], "flavour", ["garlic"], { unitGrams: 5, unitName: "clove" }),

  // Fruit
  f("bananas", "Bananas", "Bananas, raw", [89, 1.1, 22.8, 0.3], "fruit", ["bananas", "banana"], { unitGrams: 118, unitName: "banana" }),
  f("apples", "Apples", "Apples, raw, with skin", [52, 0.3, 13.8, 0.2], "fruit", ["apples", "apple"], { unitGrams: 180, unitName: "apple" }),
  f("blueberries", "Blueberries", "Blueberries, raw", [57, 0.7, 14.5, 0.3], "fruit", ["blueberries"]),
  f("avocado", "Avocados", "Avocados, raw, all commercial varieties", [160, 2.0, 8.5, 14.7], "fat", ["avocados", "avocado"], { unitGrams: 150, unitName: "avocado" }),
  f("lemon", "Lemons", "Lemons, raw, without peel", [29, 1.1, 9.3, 0.3], "flavour", ["lemons", "lemon"], { unitGrams: 60, unitName: "lemon" }),

  // Fats and staples
  f("olive-oil", "Olive oil", "Oil, olive, salad or cooking", [884, 0, 0, 100], "fat", ["olive oil", "oil", "vegetable oil", "rapeseed oil"], { staple: true }),
  f("butter", "Butter", "Butter, salted", [717, 0.9, 0.1, 81.1], "fat", ["butter"]),
  f("peanut-butter", "Peanut butter", "Peanut butter, smooth style, without salt", [588, 25.1, 20.0, 50.4], "fat", ["peanut butter"]),
  f("honey", "Honey", "Honey", [304, 0.3, 82.4, 0], "flavour", ["honey"]),
  f("soy-sauce", "Soy sauce", "Soy sauce made from soy (tamari)", [60, 10.5, 5.6, 0.1], "flavour", ["soy sauce", "soy"]),
  f("salt", "Salt", "Salt, table", [0, 0, 0, 0], "flavour", ["salt", "sea salt"], { staple: true }),
  f("black-pepper", "Black pepper", "Spices, pepper, black", [251, 10.4, 64.0, 3.3], "flavour", ["black pepper"], { staple: true }),
  f("spices", "Dried spices", "Spices, paprika", [282, 14.1, 54.0, 12.9], "flavour", ["spices", "paprika", "cumin", "chilli powder", "chilli flakes", "mixed herbs", "oregano", "curry powder"], { staple: true }),
  f("stock-cube", "Stock cube", "Soup, bouillon cubes and granules, low sodium, dry", [438, 16.7, 25.0, 30.0], "flavour", ["stock cube", "stock cubes", "stock"], { staple: true, unitGrams: 10, unitName: "cube" }),
];

export const FOOD_BY_ID: Record<string, Food> = Object.fromEntries(FOODS.map((x) => [x.id, x]));

export const DEFAULT_STAPLES = FOODS.filter((x) => x.staple).map((x) => x.id);

/** Find the food whose longest alias appears in a cleaned, lowercase phrase. */
export function matchFood(phrase: string): { food: Food; alias: string } | null {
  const p = ` ${phrase.toLowerCase().replace(/[^a-z0-9%ç ]+/g, " ").replace(/\s+/g, " ").trim()} `;
  // also try each word without a plural s ("thighs" finds "chicken thigh")
  const singular = p.replace(/([a-z]{3,})s(?= )/g, "$1");
  let best: { food: Food; alias: string } | null = null;
  for (const food of FOODS) {
    for (const alias of food.aliases) {
      if ((p.includes(` ${alias} `) || singular.includes(` ${alias} `)) && (!best || alias.length > best.alias.length)) best = { food, alias };
    }
  }
  return best;
}

export function macrosFor(per100g: Macros, grams: number): Macros {
  const k = grams / 100;
  return { kcal: per100g.kcal * k, protein: per100g.protein * k, carbs: per100g.carbs * k, fat: per100g.fat * k };
}

export function addMacros(a: Macros, b: Macros): Macros {
  return { kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat };
}

export const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
