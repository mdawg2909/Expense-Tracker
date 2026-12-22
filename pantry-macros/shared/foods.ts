/**
 * Bundled nutrition reference, per 100 g edible portion.
 *
 * Every number comes from a named row of a public food composition table,
 * imported by scripts/import_nutrition.py into nutrition.generated.json:
 * CoFID 2021 (UK) where it has the food, FoodData Central SR Legacy where it
 * does not. Carbohydrate is available carbohydrate, as on UK labels. Every
 * figure in the app is labelled an estimate: brands, cuts and cooking change
 * the real numbers.
 */
import table from "./nutrition.generated.json";

export type Macros = { kcal: number; protein: number; carbs: number; fat: number };

export type FoodRole = "protein" | "carb" | "veg" | "fruit" | "dairy" | "fat" | "flavour";

export interface FoodSource {
  db: "CoFID 2021" | "FDC SR Legacy" | "FDC Foundation";
  code: string; // CoFID food code or FDC id
  name: string; // the row's own name
}

export interface Food {
  id: string;
  name: string;
  per100g: Macros;
  source: FoodSource;
  carbBasis: "available" | "by-difference"; // what the source reported; carbs here are always available carbohydrate
  cookedYield?: number; // cooked weight per gram raw, for meat, fish, grains, pulses, potatoes
  role: FoodRole;
  aliases: string[]; // lowercase words/phrases that identify it in a cleaned line
  unitGrams?: number; // weight of one "each" (egg, banana, onion)
  unitName?: string;
  pack?: number; // grams in the usual UK pack, for a receipt line that prints no size
  packEach?: number; // or how many come in the usual pack (apples)
  staple?: boolean; // offered as always-available by default
}

type Row = { per100g: Macros; source: FoodSource; carbBasis: Food["carbBasis"]; cookedYield?: number };
const ROWS = table.foods as Record<string, Row>;

const f = (id: string, name: string, role: FoodRole, aliases: string[], extra: Partial<Food> = {}): Food => {
  const row = ROWS[id];
  if (!row) throw new Error(`No nutrition row for ${id}: add it to data/foods.map.json and run the import.`);
  const food: Food = { id, name, per100g: row.per100g, source: row.source, carbBasis: row.carbBasis, role, aliases, ...extra };
  if (row.cookedYield) food.cookedYield = row.cookedYield;
  return food;
};

/** "CoFID 2021 18-290: Chicken, light meat, raw" */
export const sourceLabel = (food: Pick<Food, "source">) => `${food.source.db} ${food.source.code}: ${food.source.name}`;

export const FOODS: Food[] = [
  // Proteins
  f("chicken-breast", "Chicken breast", "protein", ["chicken breast", "chicken fillet", "chicken breast fillet"]),
  f("chicken-thigh", "Chicken thighs", "protein", ["chicken thigh"]),
  f("beef-mince-5", "Lean beef mince 5%", "protein", ["beef mince", "lean beef mince", "minced beef", "ground beef"], { pack: 500 }),
  f("beef-mince-10", "Beef mince 10%", "protein", ["beef steak mince", "steak mince", "beef mince 10%", "mince 10%", "beef mince 12%", "beef mince 15%"], { pack: 500 }),
  f("ham", "Ham", "protein", ["ham", "smoked ham", "cooked ham", "honey roast ham", "wafer thin ham"], { pack: 200 }),
  f("turkey-mince", "Turkey mince", "protein", ["turkey mince", "ground turkey"]),
  f("salmon", "Salmon fillets", "protein", ["salmon"]),
  f("cod", "Cod fillets", "protein", ["cod"]),
  f("tuna-water", "Tuna in spring water", "protein", ["tuna"]),
  f("eggs", "Eggs", "protein", ["eggs", "egg"], { unitGrams: 50, unitName: "egg" }),
  f("tofu", "Firm tofu", "protein", ["tofu"]),
  f("prawns", "King prawns", "protein", ["prawns", "king prawns", "shrimp"]),
  f("chickpeas", "Chickpeas", "carb", ["chickpeas", "chick peas"]),
  f("kidney-beans", "Red kidney beans", "carb", ["kidney beans", "red kidney beans"]),
  f("lentils", "Red lentils", "carb", ["lentils", "red lentils"]),

  // Dairy
  f("greek-yogurt-0", "0% Greek-style yoghurt", "dairy", ["greek yoghurt", "greek yogurt", "greek style yoghurt", "greek style yogurt", "yoghurt", "yogurt"]),
  f("milk-semi", "Semi-skimmed milk", "dairy", ["semi skimmed milk", "milk"], { unitGrams: 1030, unitName: "litre" }),
  f("cheddar", "Mature cheddar", "dairy", ["cheddar", "mature cheddar"], { pack: 400 }),
  f("cottage-cheese", "Cottage cheese", "dairy", ["cottage cheese"]),
  f("feta", "Feta", "dairy", ["feta"]),

  // Carbs
  f("basmati-rice", "Rice", "carb", ["basmati rice", "basmati", "rice", "long grain rice", "white rice"], { pack: 1000 }),
  f("white-bread", "White bread", "carb", ["white bread", "medium white", "thick white", "soft white", "white loaf", "toastie loaf", "sliced white"], { unitGrams: 800, unitName: "loaf" }),
  f("muesli", "Muesli", "carb", ["muesli"], { pack: 750 }),
  f("baked-beans", "Baked beans", "carb", ["baked beans", "beans in tomato sauce"], { unitGrams: 415, unitName: "tin" }),
  f("oats", "Rolled oats", "carb", ["rolled oats", "porridge oats", "oats"]),
  f("wholewheat-pasta", "Wholewheat pasta", "carb", ["wholewheat pasta", "whole wheat pasta", "wholewheat penne", "wholewheat fusilli"]),
  f("pasta", "Pasta", "carb", ["pasta", "penne", "fusilli", "spaghetti"], { pack: 500 }),
  f("sweet-potato", "Sweet potatoes", "carb", ["sweet potatoes", "sweet potato"], { unitGrams: 200, unitName: "potato" }),
  f("potatoes", "Potatoes", "carb", ["potatoes", "baking potatoes", "maris piper"], { unitGrams: 200, unitName: "potato" }),
  f("wholemeal-bread", "Wholemeal bread", "carb", ["wholemeal bread", "wholemeal loaf", "brown bread", "bread"], { unitGrams: 40, unitName: "slice" }),
  f("tortilla-wraps", "Tortilla wraps", "carb", ["tortilla wraps", "wraps", "tortillas"], { unitGrams: 62, unitName: "wrap" }),
  f("couscous", "Couscous", "carb", ["couscous"]),
  f("quinoa", "Quinoa", "carb", ["quinoa"]),

  // Veg
  f("broccoli", "Broccoli", "veg", ["broccoli", "tenderstem"]),
  f("spinach", "Spinach", "veg", ["spinach", "baby spinach"]),
  f("red-onion", "Onions", "veg", ["red onions", "red onion", "onions", "onion", "brown onions"], { unitGrams: 150, unitName: "onion", pack: 1000 }),
  f("chopped-tomatoes", "Chopped tomatoes", "veg", ["chopped tomatoes", "tinned tomatoes", "plum tomatoes"]),
  f("peas", "Frozen peas", "veg", ["garden peas", "peas", "petits pois"]),
  f("red-pepper", "Red peppers", "veg", ["red peppers", "red pepper", "peppers", "pepper"], { unitGrams: 160, unitName: "pepper" }),
  f("carrots", "Carrots", "veg", ["carrots", "carrot"], { unitGrams: 70, unitName: "carrot", pack: 1000 }),
  f("mushrooms", "Mushrooms", "veg", ["mushrooms", "chestnut mushrooms"]),
  f("tomatoes", "Tomatoes", "veg", ["cherry tomatoes", "tomatoes", "vine tomatoes"]),
  f("courgette", "Courgettes", "veg", ["courgettes", "courgette"], { unitGrams: 200, unitName: "courgette" }),
  f("garlic", "Garlic", "flavour", ["garlic"], { unitGrams: 5, unitName: "clove" }),

  // Fruit
  f("bananas", "Bananas", "fruit", ["bananas", "banana"], { unitGrams: 118, unitName: "banana" }),
  f("apples", "Apples", "fruit", ["apples", "apple"], { unitGrams: 180, unitName: "apple", packEach: 6 }),
  f("blueberries", "Blueberries", "fruit", ["blueberries"]),
  f("avocado", "Avocados", "fat", ["avocados", "avocado"], { unitGrams: 150, unitName: "avocado" }),
  f("lemon", "Lemons", "flavour", ["lemons", "lemon"], { unitGrams: 60, unitName: "lemon" }),

  // Added for the recipe library: each from a checked CoFID 2021 or SR Legacy row
  f("egg-noodles", "Egg noodles", "carb", ["egg noodles", "medium egg noodles", "noodles"]),
  f("rice-noodles", "Rice noodles", "carb", ["rice noodles", "flat rice noodles", "pad thai noodles", "vermicelli rice noodles"]),
  f("pitta", "Pitta bread", "carb", ["pitta bread", "pittas", "pitta", "pita bread", "pita"], { unitGrams: 60, unitName: "pitta" }),
  f("naan", "Naan bread", "carb", ["naan bread", "naans", "naan"], { unitGrams: 130, unitName: "naan" }),
  f("mozzarella", "Mozzarella", "dairy", ["mozzarella", "light mozzarella"]),
  f("parmesan", "Parmesan", "dairy", ["parmesan", "parmigiano reggiano", "grana padano"]),
  f("cream-cheese-light", "Light soft cheese", "dairy", ["light soft cheese", "light cream cheese", "lighter soft cheese"]),
  f("coconut-milk-light", "Light coconut milk", "fat", ["light coconut milk", "reduced fat coconut milk"]),
  f("cashews", "Cashew nuts", "fat", ["cashew nuts", "cashews"]),
  f("pesto", "Green pesto", "fat", ["green pesto", "basil pesto", "pesto"]),
  f("sweetcorn", "Sweetcorn", "veg", ["sweetcorn", "sweet corn"]),
  f("green-beans", "Green beans", "veg", ["green beans", "fine beans", "french beans"]),
  f("cauliflower", "Cauliflower", "veg", ["cauliflower"], { unitGrams: 600, unitName: "cauliflower" }),
  f("butternut-squash", "Butternut squash", "veg", ["butternut squash", "butternut"], { unitGrams: 900, unitName: "squash" }),
  f("lettuce", "Lettuce", "veg", ["little gem", "romaine lettuce", "iceberg lettuce", "cos lettuce", "lettuce"]),
  f("cucumber", "Cucumber", "veg", ["cucumber"], { unitGrams: 300, unitName: "cucumber" }),
  f("spring-onions", "Spring onions", "veg", ["spring onions", "spring onion", "salad onions"]),
  f("ginger", "Fresh ginger", "flavour", ["root ginger", "fresh ginger", "ginger"]),
  f("coriander", "Fresh coriander", "flavour", ["fresh coriander", "coriander"]),
  f("lime", "Limes", "flavour", ["limes", "lime"], { unitGrams: 45, unitName: "lime" }),
  f("pineapple", "Pineapple chunks in juice", "fruit", ["pineapple chunks", "pineapple"]),
  f("curry-paste", "Curry paste", "flavour", ["thai green curry paste", "thai red curry paste", "green curry paste", "red curry paste", "curry paste", "tikka paste", "korma paste"]),
  f("mango-chutney", "Mango chutney", "flavour", ["mango chutney"]),

  // Fats and staples
  f("olive-oil", "Olive oil", "fat", ["olive oil", "oil", "vegetable oil", "rapeseed oil"], { staple: true }),
  f("butter", "Butter", "fat", ["butter"]),
  f("peanut-butter", "Peanut butter", "fat", ["peanut butter"]),
  f("honey", "Honey", "flavour", ["honey"]),
  f("soy-sauce", "Soy sauce", "flavour", ["soy sauce", "soy"]),
  f("salt", "Salt", "flavour", ["salt", "sea salt"], { staple: true }),
  f("black-pepper", "Black pepper", "flavour", ["black pepper"], { staple: true }),
  f("spices", "Dried spices", "flavour", ["spices", "paprika", "smoked paprika", "cumin", "ground cumin", "chilli powder", "chilli flakes", "mixed herbs", "oregano", "curry powder", "turmeric", "garam masala", "cinnamon", "thyme", "five spice", "allspice", "cayenne", "cayenne pepper", "rosemary", "dried mint"], { staple: true, pack: 40 }),
  f("stock-cube", "Stock cube", "flavour", ["stock cube", "stock cubes", "stock"], { staple: true, unitGrams: 10, unitName: "cube" }),
];

export const FOOD_BY_ID: Record<string, Food> = Object.fromEntries(FOODS.map((x) => [x.id, x]));

export const DEFAULT_STAPLES = FOODS.filter((x) => x.staple).map((x) => x.id);

/** Find the food whose longest alias appears in a cleaned, lowercase phrase. */
export function matchFood(phrase: string): { food: Food; alias: string } | null {
  const p = ` ${phrase.toLowerCase().replace(/[^a-z0-9%ç ]+/g, " ").replace(/\s+/g, " ").trim()} `;
  // also try each word without a plural s ("thighs" finds "chicken thigh")
  const singular = p.replace(/([a-z]{3,})s(?= )/g, "$1");
  let best: { food: Food; alias: string } | null = null;
  let bestScore = 0;
  for (const food of FOODS) {
    for (const alias of food.aliases) {
      // exact phrase, or with one extra word between its words ("turkey breast mince")
      const exact = p.includes(` ${alias} `) || singular.includes(` ${alias} `);
      const gapped = !exact && alias.includes(" ") && gappedPattern(alias).test(singular.replace(/ /g, "  "));
      const score = exact ? 1000 + alias.length : gapped ? alias.length : 0; // any exact name beats a gapped one
      if (score > bestScore) [best, bestScore] = [{ food, alias }, score];
    }
  }
  // the figure on the pack says which mince it is, whatever the cut is called
  const fat = best?.food.id.startsWith("beef-mince") ? p.match(/ (\d{1,2})%/) : null;
  if (best && fat) best = { ...best, food: FOOD_BY_ID[Number(fat[1]) <= 7 ? "beef-mince-5" : "beef-mince-10"] };
  return best;
}

const GAPS = new Map<string, RegExp>();
/** " turkey mince " also matches " turkey breast mince ", one word between each pair at most. */
const gappedPattern = (alias: string) => {
  let re = GAPS.get(alias);
  if (!re) GAPS.set(alias, (re = new RegExp(` ${alias.split(" ").map((w) => w.replace(/s$/, "")).join("s?(?:  [a-z0-9%]+)?  ")}s? `)));
  return re;
};

export function macrosFor(per100g: Macros, grams: number): Macros {
  const k = grams / 100;
  return { kcal: per100g.kcal * k, protein: per100g.protein * k, carbs: per100g.carbs * k, fat: per100g.fat * k };
}

export function addMacros(a: Macros, b: Macros): Macros {
  return { kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat };
}

export const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
