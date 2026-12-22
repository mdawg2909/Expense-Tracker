/**
 * Breakfasts: oats (porridge, overnight, baked, pancakes), yoghurt bowls and
 * eggs every way. Sweet ones lean on fruit and a little honey; savoury ones
 * are seasoned and the eggs are cooked to a clear cue.
 */
import {
  cap, family, inFat, join, oil, PEPPER, SALT, season, sentence, the,
  type Meal, type Name, type Slot, type Steps, type Template, type Cuisine,
} from "./kit";

const opt = (any: string[], grams: number, extra: Partial<Slot> = {}): Slot => ({ any, grams, optional: true, ...extra });
const req = (any: string[], grams: number, extra: Partial<Slot> = {}): Slot => ({ any, grams, ...extra });

interface Dish {
  key: string;
  title: (n: Name, f: Name) => string;
  summary: string;
  minutes: number;
  meal?: Meal[];
  cuisine?: Cuisine;
  sweet?: boolean;
  slots: Slot[];
  steps: (n: Name, f: Name) => Steps;
}
const dish = (d: Dish): Omit<Template, "id"> & { key: string } => ({ meal: ["breakfast"], cuisine: "British", ...d });

// ---------------------------------------------------------------------------
// Oats and yoghurt (sweet)

const OATS: Slot = { any: ["oats"], grams: 50, min: 30, max: 100 };
const MILK: Slot = { any: ["milk-semi"], grams: 200, min: 0, max: 350 };
const YOG = (g = 100, max = 300): Slot => ({ any: ["greek-yogurt-0"], grams: g, min: 0, max });
const HONEY = opt(["honey"], 8, { min: 0, max: 20 });
const PB = (g = 15): Slot => ({ any: ["peanut-butter"], grams: g, min: 0, max: 30 });
const BERRIES = (g = 80): Slot => opt(["blueberries"], g);
const BANANA = (g = 100): Slot => opt(["bananas"], g);
const CINNAMON = opt(["spices"], 1);
const fruitWord = (f: string) => (f === "bananas" ? "banana" : f === "blueberries" ? "blueberry" : f === "apples" ? "apple" : "");
/** How a fruit goes on top. */
const fruitTop = (id: string, n: string) => (id === "bananas" ? `the sliced ${n}` : id === "apples" ? `the grated ${n}` : `the ${n}`);
/** Liquid for oats: the milk, or water when the milk was fitted out. */
const liquid = (milk: string) => (milk ? `the ${milk} and a splash of water` : "250 ml water");

const OAT_DISHES: Dish[] = [
  {
    key: "protein-porridge", title: (n, f) => `protein porridge${n(3) ? ` with ${f(3) === "bananas" ? "banana" : n(3)}` : ""}`, summary: "Creamy porridge with Greek yoghurt stirred through for a big protein boost, topped with fruit.", minutes: 10, sweet: true,
    slots: [OATS, MILK, YOG(120), { any: ["blueberries", "bananas"], grams: 80, optional: true }, HONEY, CINNAMON],
    steps: (n, f) => [
      { text: `Put the ${n(0)} in a small pan with ${liquid(n(1))}${n(5) ? " and the spices (a pinch of cinnamon)" : ""}. Simmer for 4–5 minutes, stirring often, until thick and creamy.`, minutes: 5 },
      { text: `Take off the heat and leave for 1 minute. ${n(2) ? `Stir in the ${n(2)} off the heat, so it stays smooth.` : "Loosen with a splash more water if needed."}` },
      { text: `Spoon into a bowl and top with ${join([n(3) && fruitTop(f(3), n(3)), n(4) && `a drizzle of the ${n(4)}`]) || "a little more cinnamon"}.`.replace("a little more cinnamon", n(5) ? "a little more of the spices" : "a splash of cold water") },
    ],
  },
  {
    key: "banana-pb-porridge", title: (n) => `banana${n(3) ? " and peanut butter" : ""} porridge`, summary: "Porridge with sweet mashed banana cooked in, swirled with peanut butter: proper fuel for a training day.", minutes: 10, sweet: true,
    slots: [OATS, MILK, req(["bananas"], 100), PB(15), YOG(80, 200), HONEY],
    steps: (n) => [
      { text: `Mash half the ${n(2)} and put it in a small pan with the ${n(0)} and ${liquid(n(1))}. Simmer for 4–5 minutes, stirring often, until thick and creamy.`, minutes: 5 },
      { text: n(4) ? `Take off the heat and stir in the ${n(4)}.` : "Take off the heat and leave for 1 minute to thicken." },
      { text: `Spoon into a bowl, slice over the rest of the ${n(2)} and top with ${join([n(3) && `a swirl of the ${n(3)}`, n(5) && `a drizzle of the ${n(5)}`]) || "a pinch of cinnamon"}.`.replace(" and top with a pinch of cinnamon", "") },
    ],
  },
  {
    key: "apple-cinnamon-porridge", title: () => "apple and cinnamon porridge", summary: "Grated apple and warming cinnamon cooked into creamy oats, with a spoonful of yoghurt on top.", minutes: 10, sweet: true,
    slots: [OATS, MILK, req(["apples"], 90), req(["spices"], 1), YOG(80, 200), HONEY, opt(["peanut-butter"], 10, { min: 0, max: 20 })],
    steps: (n) => [
      { text: `Grate the ${n(2)}, skin and all.` },
      { text: `Put the ${n(0)}, most of the ${n(2)}, the spices (ground cinnamon) and ${liquid(n(1))} in a small pan. Simmer for 4–5 minutes, stirring often, until thick and creamy.`, minutes: 5 },
      { text: `Spoon into a bowl and top with the rest of the ${n(2)}${join([n(4) && `a spoonful of the ${n(4)}`, n(5) && `a drizzle of the ${n(5)}`, n(6) && `a little of the ${n(6)}`]) ? `, ${join([n(4) && `a spoonful of the ${n(4)}`, n(5) && `a drizzle of the ${n(5)}`, n(6) && `a little of the ${n(6)}`])}` : ""}.` },
    ],
  },
  {
    key: "overnight-berry", title: () => "blueberry overnight oats", summary: "No cooking: oats soaked overnight in milk and yoghurt, ready to grab with blueberries and honey.", minutes: 5, sweet: true,
    slots: [OATS, MILK, YOG(100), req(["blueberries"], 80), HONEY, CINNAMON],
    steps: (n) => [
      { text: `Stir the ${n(0)} with ${join([n(1) ? `the ${n(1)}` : "150 ml water", n(2) && `the ${n(2)}`, n(5) && "the spices (a pinch of cinnamon)"])} in a jar or bowl.` },
      { text: `Fold in half the ${n(3)}, cover and chill overnight, or for at least 4 hours.` },
      { text: `In the morning, loosen with a splash of water if needed and top with the rest of the ${n(3)}${n(4) ? ` and a drizzle of the ${n(4)}` : ""}.` },
    ],
  },
  {
    key: "overnight-pb-banana", title: () => "peanut butter and banana overnight oats", summary: "Creamy overnight oats with peanut butter and banana: a make-ahead breakfast that tastes like a treat.", minutes: 5, sweet: true,
    slots: [OATS, MILK, YOG(100), req(["peanut-butter"], 15, { min: 10, max: 30 }), req(["bananas"], 100), HONEY],
    steps: (n) => [
      { text: `Mash half the ${n(4)} and stir it with the ${n(0)}, ${join([n(1) ? `the ${n(1)}` : "150 ml water", n(2) && `the ${n(2)}`, `the ${n(3)}`])} in a jar or bowl.` },
      { text: "Cover and chill overnight, or for at least 4 hours." },
      { text: `In the morning, loosen with a splash of water if needed and top with the rest of the ${n(4)}, sliced${n(5) ? `, and a drizzle of the ${n(5)}` : ""}.` },
    ],
  },
  {
    key: "bircher", title: () => "apple Bircher muesli", summary: "The Swiss classic: oats soaked overnight with grated apple, yoghurt and milk, finished with a little honey.", minutes: 5, sweet: true, cuisine: "French-style",
    slots: [OATS, MILK, YOG(120), req(["apples"], 90), HONEY, CINNAMON, opt(["blueberries"], 50)],
    steps: (n) => [
      { text: `Grate the ${n(3)}, skin and all, and stir it with the ${n(0)}, ${join([n(1) ? `the ${n(1)}` : "150 ml water", n(2) && `the ${n(2)}`, n(5) && "the spices (a pinch of cinnamon)"])}.` },
      { text: "Cover and chill overnight, or for at least 4 hours." },
      { text: `In the morning, stir well${join([n(6) && `scatter over the ${n(6)}`, n(4) && `drizzle with the ${n(4)}`]) ? `, ${join([n(6) && `scatter over the ${n(6)}`, n(4) && `drizzle with the ${n(4)}`])}` : ""} and serve.` },
    ],
  },
  {
    key: "overnight-protein", title: () => "high-protein overnight oats", summary: "Overnight oats made thick with plenty of Greek yoghurt: 30 g of protein before you leave the house.", minutes: 5, sweet: true,
    slots: [OATS, MILK, { any: ["greek-yogurt-0"], grams: 170, min: 100, max: 350 }, { any: ["bananas", "blueberries", "apples"], grams: 80, optional: true }, HONEY, CINNAMON],
    steps: (n, f) => [
      { text: `Stir the ${n(0)} with ${join([`the ${n(2)}`, n(1) ? `the ${n(1)}` : "100 ml water", n(5) && "the spices (a pinch of cinnamon)"])} in a jar or bowl.` },
      { text: "Cover and chill overnight, or for at least 4 hours." },
      { text: `In the morning, loosen with a splash of water if needed${join([n(3) && fruitTop(f(3), n(3)), n(4) && `a drizzle of the ${n(4)}`]) ? ` and top with ${join([n(3) && fruitTop(f(3), n(3)), n(4) && `a drizzle of the ${n(4)}`])}` : ""}.` },
    ],
  },
  {
    key: "baked-blueberry", title: () => "blueberry baked oats", summary: "Like a warm blueberry muffin, but made with oats, banana and egg: soft, cakey and filling.", minutes: 30, sweet: true,
    slots: [OATS, req(["bananas"], 80), req(["eggs"], 50), MILK, req(["blueberries"], 60), HONEY, CINNAMON, YOG(80, 200)],
    steps: (n) => [
      { text: "Heat the oven to 180°C (160°C fan)." },
      { text: `Mash the ${n(1)} in an ovenproof dish, then beat in the ${n(2)}, ${join([`the ${n(0)}`, n(3) ? `the ${n(3)}` : "100 ml water", n(5) && `the ${n(5)}`, n(6) && "the spices (a pinch of cinnamon)"])}. Fold in most of the ${n(4)} and scatter the rest on top.` },
      { text: `Bake for 20–25 minutes, until risen and set in the middle, with the egg cooked through.${n(7) ? ` Serve warm with the ${n(7)}.` : ""}`, minutes: 25 },
    ],
  },
  {
    key: "baked-pb-banana", title: () => "peanut butter and banana baked oats", summary: "Warm, cakey oats with banana and a gooey peanut butter centre. Breakfast that feels like pudding.", minutes: 30, sweet: true,
    slots: [OATS, req(["bananas"], 100), req(["eggs"], 50), MILK, req(["peanut-butter"], 15, { min: 10, max: 30 }), HONEY, YOG(80, 200)],
    steps: (n) => [
      { text: "Heat the oven to 180°C (160°C fan)." },
      { text: `Mash most of the ${n(1)} in an ovenproof dish, then beat in the ${n(2)}, ${join([`the ${n(0)}`, n(3) ? `the ${n(3)}` : "100 ml water", n(5) && `the ${n(5)}`])}. Dot the ${n(4)} over the top and push it in, then top with the rest of the ${n(1)}, sliced.` },
      { text: `Bake for 20–25 minutes, until risen and set in the middle, with the egg cooked through.${n(6) ? ` Serve warm with the ${n(6)}.` : ""}`, minutes: 25 },
    ],
  },
  {
    key: "banana-pancakes", title: () => "banana oat pancakes", summary: "Three-ingredient pancakes blitzed from oats, banana and egg, stacked with yoghurt and berries.", minutes: 20, sweet: true,
    slots: [OATS, req(["bananas"], 100), { any: ["eggs"], grams: 100, min: 50, max: 150, step: 50 }, oil(3, 8), MILK, YOG(100), BERRIES(60), HONEY],
    steps: (n) => [
      { text: `Blitz the ${n(0)} to a flour in a blender, then add the ${n(1)}, the ${n(2)}${n(4) ? ` and a splash of the ${n(4)}` : ""} and blitz to a thick batter.` },
      { text: `Heat a non-stick frying pan over a medium heat${n(3) ? ` with a little of the ${n(3)}` : ""}. Fry small ladlefuls for 2 minutes a side, until golden and the egg is set through.`, minutes: 8 },
      { text: join([n(5) && `the ${n(5)}`, n(6) && `the ${n(6)}`, n(7) && `a drizzle of the ${n(7)}`]) ? `Stack the pancakes and top with ${join([n(5) && `the ${n(5)}`, n(6) && `the ${n(6)}`, n(7) && `a drizzle of the ${n(7)}`])}.` : "Stack the pancakes and serve warm." },
    ],
  },
  {
    key: "cottage-pancakes", title: () => "cottage cheese protein pancakes", summary: "Fluffy pancakes blended from oats, eggs and cottage cheese: over 30 g of protein, no powder needed.", minutes: 20, sweet: true,
    slots: [OATS, { any: ["eggs"], grams: 100, min: 50, max: 150, step: 50 }, { any: ["cottage-cheese"], grams: 120, min: 60, max: 250 }, oil(3, 8), BERRIES(60), BANANA(60), HONEY],
    steps: (n) => [
      { text: `Blitz the ${n(0)}, ${n(1)} and ${n(2)} to a smooth, thick batter.` },
      { text: `Heat a non-stick frying pan over a medium heat${n(3) ? ` with a little of the ${n(3)}` : ""}. Fry small ladlefuls for 2 minutes a side, until golden and the egg is set through.`, minutes: 8 },
      { text: `Stack the pancakes and top with ${join([n(4) && `the ${n(4)}`, n(5) && `the sliced ${n(5)}`, n(6) && `a drizzle of the ${n(6)}`]) || "a little more of the cottage cheese"}.` },
    ],
  },
  {
    key: "yoghurt-bowl", title: () => "Greek yoghurt bowl with berries and toasted oats", summary: "Thick Greek yoghurt with juicy berries, honey and crunchy toasted oats: five minutes, lots of protein.", minutes: 5, sweet: true, meal: ["breakfast", "lunch"],
    slots: [{ any: ["greek-yogurt-0"], grams: 200, min: 120, max: 400 }, req(["blueberries"], 80), { any: ["oats"], grams: 30, min: 30, max: 60 }, HONEY, opt(["bananas"], 60), opt(["peanut-butter"], 10, { min: 0, max: 20 })],
    steps: (n) => [
      { text: `Dry-fry the ${n(2)} in a frying pan over a medium heat for 3 minutes, shaking the pan, until golden and nutty.`, minutes: 3 },
      { text: `Spoon the ${n(0)} into a bowl and top with the ${n(1)}${n(4) ? ` and the sliced ${n(4)}` : ""}.` },
      { text: `Scatter over the toasted ${n(2)}${join([n(5) && `a swirl of the ${n(5)}`, n(3) && `a drizzle of the ${n(3)}`]) ? ` and finish with ${join([n(5) && `a swirl of the ${n(5)}`, n(3) && `a drizzle of the ${n(3)}`])}` : ""}.` },
    ],
  },
  {
    key: "apple-pb-yoghurt", title: () => "apple, cinnamon and peanut butter yoghurt bowl", summary: "Crisp apple, cinnamon and peanut butter over thick yoghurt: tastes like apple pie, packs in protein.", minutes: 5, sweet: true, meal: ["breakfast", "lunch"],
    slots: [{ any: ["greek-yogurt-0"], grams: 200, min: 120, max: 400 }, req(["apples"], 100), req(["peanut-butter"], 15, { min: 10, max: 30 }), req(["spices"], 1), HONEY, { any: ["oats"], grams: 30, min: 30, max: 60, optional: true }],
    steps: (n) => [
      { text: `Dice the ${n(1)} and toss with the spices (ground cinnamon).` },
      { text: `Spoon the ${n(0)} into a bowl and top with the ${n(1)}${n(5) ? ` and the ${n(5)}` : ""}.` },
      { text: `Warm the ${n(2)} for 10 seconds in the microwave so it drizzles, and spoon it over${n(4) ? ` with the ${n(4)}` : ""}.`, minutes: 1 },
    ],
  },
  {
    key: "cottage-fruit", title: (n) => `cottage cheese, blueberry${n(3) ? " and honey" : ""} bowl`, summary: "Cottage cheese with blueberries, banana and a drizzle of honey: a quick high-protein breakfast or snack.", minutes: 5, sweet: true, meal: ["breakfast", "lunch"],
    slots: [{ any: ["cottage-cheese"], grams: 200, min: 120, max: 300 }, req(["blueberries"], 80), opt(["bananas"], 60), HONEY, { any: ["oats"], grams: 30, min: 30, max: 50, optional: true }],
    steps: (n) => [
      n(4) ? { text: `Dry-fry the ${n(4)} in a frying pan for 3 minutes, shaking the pan, until golden.`, minutes: 3 } : { text: `Rinse the ${n(1)} and pat dry.` },
      { text: `Spoon the ${n(0)} into a bowl and top with the ${n(1)}${n(2) ? ` and the sliced ${n(2)}` : ""}.` },
      { text: `Finish with ${join([n(4) && `the toasted ${n(4)}`, n(3) && `a drizzle of the ${n(3)}`]) || "a few more blueberries"}.`.replace("a few more blueberries", `a few more of the ${n(1)}`) },
    ],
  },
  {
    key: "muesli-yoghurt", title: (n) => `muesli with yoghurt${n(2) ? " and berries" : ""}`, summary: "Crunchy muesli over thick Greek yoghurt with berries: two minutes, and plenty of protein.", minutes: 5, sweet: true,
    slots: [{ any: ["muesli"], grams: 60, min: 40, max: 100 }, { any: ["greek-yogurt-0"], grams: 200, min: 120, max: 400 }, BERRIES(80), HONEY, opt(["apples", "bananas"], 60)],
    steps: (n, f) => [
      { text: `Spoon the ${n(1)} into a bowl.${n(4) ? ` ${f(4) === "apples" ? "Grate" : "Slice"} the ${n(4)}.` : ""}` },
      { text: `Scatter over the ${n(0)}${join([n(2) && `the ${n(2)}`, n(4) && `the ${n(4)}`]) ? ` and top with ${join([n(2) && `the ${n(2)}`, n(4) && `the ${n(4)}`])}` : ""}.` },
      { text: n(3) ? `Finish with a drizzle of the ${n(3)} and eat while the muesli is crunchy.` : "Eat straight away, while the muesli is crunchy." },
    ],
  },
  {
    key: "muesli-soaked", title: () => "overnight muesli with grated apple", summary: "Muesli left to soften overnight in milk and yoghurt, with fresh apple grated through it.", minutes: 5, sweet: true,
    slots: [{ any: ["muesli"], grams: 60, min: 40, max: 100 }, MILK, YOG(120), req(["apples"], 90), HONEY],
    steps: (n) => [
      { text: `Grate the ${n(3)}, skin and all, and stir it with the ${n(0)}, ${join([n(1) ? `the ${n(1)}` : "150 ml water", n(2) && `the ${n(2)}`])}.` },
      { text: "Cover and chill overnight, or for at least 2 hours." },
      { text: `Stir well, loosen with a splash of water if needed${n(4) ? ` and drizzle with the ${n(4)}` : " and serve"}.` },
    ],
  },
  {
    key: "muesli-banana", title: (n) => `muesli with banana${n(1) ? " and milk" : ""}`, summary: "A bowl of muesli with cold milk, sliced banana and a spoonful of peanut butter for staying power.", minutes: 5, sweet: true,
    slots: [{ any: ["muesli"], grams: 70, min: 40, max: 100 }, { any: ["milk-semi"], grams: 200, min: 0, max: 350 }, req(["bananas"], 100), YOG(80), opt(["peanut-butter"], 10, { min: 0, max: 25 })],
    steps: (n) => [
      { text: `Tip the ${n(0)} into a bowl and pour over ${n(1) ? `the ${n(1)}` : "a splash of water"}. Leave for 2 minutes if you like it softer.` },
      { text: `Slice the ${n(2)} over the top.` },
      { text: join([n(3) && `a spoonful of the ${n(3)}`, n(4) && `a little of the ${n(4)}`]) ? `Finish with ${join([n(3) && `a spoonful of the ${n(3)}`, n(4) && `a little of the ${n(4)}`])}.` : "Eat straight away." },
    ],
  },
];

// ---------------------------------------------------------------------------
// Eggs (savoury)

const EGGS: Slot = { any: ["eggs"], grams: 150, min: 100, max: 200, step: 50 };
const TOAST_BREAD = ["wholemeal-bread", "white-bread"];
const BREAD: Slot = { any: TOAST_BREAD, grams: 80, min: 40, max: 120, step: 40 };
const OIL = oil(5, 15);
const toast = (n: string) => ({ text: `Toast the ${n}.`, minutes: 3 });

/** Scrambled: low and slow, off the heat while still soft. */
const scramble = (eggs: string, fat: string, salt: string, pepper: string, extra = "") =>
  ({ text: `Beat the ${eggs}${extra ? ` with ${extra}` : ""} and ${season(salt, pepper)}. Cook ${inFat(fat)} over a low heat for 3–4 minutes, stirring gently, until softly set, then take off the heat.`, minutes: 4 });
/** An omelette, folded over a filling. */
const omelette = (eggs: string, fat: string, salt: string, pepper: string, filling: string) =>
  ({ text: `Beat the ${eggs} and ${season(salt, pepper)}. Pour into the hot pan${fat ? "" : ""}, swirl, and cook for 2–3 minutes, drawing the edges in, until almost set. Scatter over ${filling}, fold and cook for 1 minute more, until just set.`, minutes: 4 });

const EGG_DISHES: Dish[] = [
  {
    key: "scrambled-spinach", title: (n) => `scrambled eggs${n(5) ? " with spinach" : ""} on toast`, summary: "Soft, creamy scrambled eggs with wilted spinach on toast. The breakfast classic, done right.", minutes: 10, meal: ["breakfast", "lunch"],
    slots: [EGGS, BREAD, OIL, SALT, PEPPER, opt(["spinach"], 50), opt(["butter"], 5, { min: 0, max: 10 })],
    steps: (n) => [
      n(5) ? { text: `Wilt the ${n(5)} in a non-stick pan for 1 minute, then tip out and squeeze dry.`, minutes: 1 } : false,
      toast(n(1)),
      scramble(n(0), n(6) || n(2), n(3), n(4)),
      { text: `Pile onto the toast${n(5) ? ` with the ${n(5)}` : ""}${n(6) && n(2) ? `, drizzled with the ${n(2)}` : ""} and serve straight away.` },
    ],
  },
  {
    key: "cheesy-scrambled", title: (n) => `cheesy scrambled eggs${n(5) ? " with tomatoes" : ""} on toast`, summary: "Scrambled eggs with melting cheddar and blistered tomatoes on toast: a weekend breakfast any day.", minutes: 12, meal: ["breakfast", "lunch"],
    slots: [EGGS, BREAD, OIL, SALT, PEPPER, opt(["tomatoes"], 80), { any: ["cheddar"], grams: 20, min: 10, max: 40 }, opt(["spring-onions"], 10)],
    steps: (n) => [
      n(5) ? { text: `Halve the ${n(5)} and fry cut-side down ${inFat(n(2))} for 3 minutes, until blistered. Tip onto a plate.`, minutes: 3 } : false,
      toast(n(1)),
      scramble(n(0), n(2), n(3), n(4), n(7) && `the sliced ${n(7)}`),
      { text: `Stir the grated ${n(6)} through the eggs to melt, then pile onto the toast${n(5) ? ` with the ${n(5)}` : ""}.` },
    ],
  },
  {
    key: "omelette-mushroom", title: (n) => `mushroom${n(6) ? " and spinach" : ""} omelette`, summary: "Golden mushrooms and wilted spinach folded into a fluffy omelette. Ten minutes, lots of protein.", minutes: 15, meal: ["breakfast", "lunch"],
    slots: [EGGS, OIL, SALT, PEPPER, req(["mushrooms"], 80), opt(["cheddar", "feta"], 15, { min: 0, max: 30 }), opt(["spinach"], 40), opt(TOAST_BREAD, 40)],
    steps: (n, f) => [
      { text: `Slice the ${n(4)} and fry ${inFat(n(1))} in a small non-stick pan over a high heat for 4 minutes, until golden${n(6) ? `, adding the ${n(6)} for the last minute to wilt` : ""}. ${cap(season(n(2), n(3)))} and tip out.`, minutes: 5 },
      omelette(n(0), n(1), n(2), n(3), join([`the ${n(4)}${n(6) ? ` and ${n(6)}` : ""}`, n(5) && `the ${f(5) === "feta" ? "crumbled" : "grated"} ${n(5)}`])),
      n(7) ? { text: `Serve with the ${n(7)}, toasted.`, minutes: 3 } : { text: "Slide onto a plate and serve straight away." },
    ],
  },
  {
    key: "omelette-cheese-tomato", title: () => "cheese and tomato omelette", summary: "A fluffy omelette with melting cheddar and sweet tomatoes: quick, filling and on the table in 10 minutes.", minutes: 10, meal: ["breakfast", "lunch"],
    slots: [EGGS, OIL, SALT, PEPPER, { any: ["cheddar"], grams: 25, min: 10, max: 40 }, req(["tomatoes"], 80), opt(["spring-onions"], 10), opt(TOAST_BREAD, 40)],
    steps: (n) => [
      { text: `Halve the ${n(5)}${n(6) ? ` and slice the ${n(6)}` : ""}. Heat ${n(1) ? "the oil in " : ""}a small non-stick frying pan over a medium-high heat.`, minutes: 1 },
      omelette(n(0), n(1), n(2), n(3), the([`grated ${n(4)}`, n(5), n(6)])),
      n(7) ? { text: `Serve with the ${n(7)}, toasted.`, minutes: 3 } : { text: "Slide onto a plate and serve straight away." },
    ],
  },
  {
    key: "omelette-greek", title: (n) => `feta, spinach${n(6) ? " and tomato" : ""} omelette`, summary: "Greek flavours in a fluffy omelette: salty feta, spinach and juicy tomatoes with a pinch of oregano.", minutes: 12, meal: ["breakfast", "lunch"], cuisine: "Greek-style",
    slots: [EGGS, OIL, SALT, PEPPER, { any: ["feta"], grams: 25, min: 10, max: 40 }, req(["spinach"], 40), opt(["tomatoes"], 60), opt(["spices"], 0.5)],
    steps: (n) => [
      { text: `Wilt the ${n(5)} ${inFat(n(1))} in a small non-stick pan for 1 minute${n(6) ? `, then add the halved ${n(6)} for 1 minute more` : ""}. Tip out.`, minutes: n(6) ? 2 : 1 },
      omelette(n(0), n(1), n(2), n(3), join([`the crumbled ${n(4)}`, `the ${n(5)}${n(6) ? ` and ${n(6)}` : ""}`, n(7) && "a pinch of the spices (dried oregano)"])),
      { text: "Slide onto a plate and serve straight away." },
    ],
  },
  {
    key: "tortilla-espanola", title: () => "Spanish tortilla", summary: "Thick potato and onion omelette, cooked slowly until golden. Lovely warm for breakfast or cold for lunch.", minutes: 40, meal: ["breakfast", "lunch", "dinner"], cuisine: "Spanish-style",
    slots: [{ any: ["eggs"], grams: 150, min: 100, max: 200, step: 50 }, { any: ["potatoes"], grams: 200, min: 100, max: 300 }, oil(10, 20), SALT, PEPPER, opt(["red-onion"], 60), opt(["spinach", "red-pepper"], 40)],
    steps: (n) => [
      { text: `Peel and thinly slice the ${n(1)}${n(5) ? ` and slice the ${n(5)}` : ""}. Cook gently ${inFat(n(2))} in a small non-stick frying pan with a lid, covered, for 15 minutes, turning now and then, until the potatoes are soft.`, minutes: 15 },
      { text: `Beat the ${n(0)} and ${season(n(3), n(4))}. Stir in the potatoes${n(6) ? ` and the ${n(6) === "spinach" ? n(6) : `diced ${n(6)}`}` : ""}, and leave for 5 minutes.`, minutes: 5 },
      { text: `Pour back into the pan and cook over a low heat for 8 minutes, until set underneath. Turn out onto a plate, slide back in and cook for 3 minutes more, until the egg is just set in the middle.`, minutes: 11 },
    ],
  },
  {
    key: "muffins-spinach-feta", title: () => "spinach and feta egg muffins", summary: "Make-ahead egg muffins with spinach, feta and tomatoes: grab two from the fridge on the way out.", minutes: 30, meal: ["breakfast", "lunch"],
    slots: [EGGS, oil(3, 6), SALT, PEPPER, req(["spinach"], 40), { any: ["feta"], grams: 25, min: 10, max: 40 }, opt(["tomatoes"], 50), opt(["red-onion", "spring-onions"], 20)],
    steps: (n, f) => [
      { text: `Heat the oven to 200°C (180°C fan). ${n(1) ? `Brush a muffin tin with the ${n(1)}.` : "Line a muffin tin with paper cases."}` },
      { text: `Shred the ${n(4)}${n(6) ? `, quarter the ${n(6)}` : ""}${n(7) ? ` and finely chop the ${n(7)}` : ""}, and divide between the holes with the crumbled ${n(5)}.` },
      { text: `Beat the ${n(0)} and ${season(n(2), n(3))}, pour over and bake for 18–20 minutes, until puffed and set in the middle.`, minutes: 20 },
    ],
  },
  {
    key: "muffins-pepper-cheddar", title: () => "pepper and cheddar egg muffins", summary: "Colourful egg muffins with red pepper, spring onion and cheddar. Batch-cook for the week.", minutes: 30, meal: ["breakfast", "lunch"],
    slots: [EGGS, oil(3, 6), SALT, PEPPER, req(["red-pepper"], 50), { any: ["cheddar"], grams: 20, min: 10, max: 40 }, opt(["spring-onions"], 15), opt(["spices"], 0.5)],
    steps: (n) => [
      { text: `Heat the oven to 200°C (180°C fan). ${n(1) ? `Brush a muffin tin with the ${n(1)}.` : "Line a muffin tin with paper cases."}` },
      { text: `Dice the ${n(4)}${n(6) ? ` and slice the ${n(6)}` : ""}, and divide between the holes with most of the grated ${n(5)}.` },
      { text: `Beat the ${n(0)}${n(7) ? " with the spices (smoked paprika)" : ""} and ${season(n(2), n(3))}. Pour over, top with the rest of the ${n(5)} and bake for 18–20 minutes, until puffed and set in the middle.`, minutes: 20 },
    ],
  },
  {
    key: "muffins-mushroom", title: (n) => `${n(6) ? "mushroom, tomato" : "mushroom"} and cottage cheese egg muffins`, summary: "Light, fluffy egg muffins with mushrooms, tomatoes and cottage cheese for extra protein.", minutes: 30, meal: ["breakfast", "lunch"],
    slots: [EGGS, oil(3, 6), SALT, PEPPER, req(["mushrooms"], 50), { any: ["cottage-cheese"], grams: 60, min: 30, max: 120 }, opt(["tomatoes"], 50), opt(["spinach"], 30)],
    steps: (n) => [
      { text: `Heat the oven to 200°C (180°C fan). ${n(1) ? `Brush a muffin tin with the ${n(1)}.` : "Line a muffin tin with paper cases."}` },
      { text: `Finely chop the ${n(4)}${n(6) ? `, quarter the ${n(6)}` : ""}${n(7) ? ` and shred the ${n(7)}` : ""}, and divide between the holes.` },
      { text: `Beat the ${n(0)} with the ${n(5)} and ${season(n(2), n(3))}, pour over and bake for 18–20 minutes, until puffed and set in the middle.`, minutes: 20 },
    ],
  },
  {
    key: "shakshuka", title: () => "shakshuka", summary: "Eggs gently poached in a smoky, spiced tomato and pepper sauce. Mop it up with toast.", minutes: 30, meal: ["breakfast", "lunch", "dinner"], cuisine: "Middle Eastern",
    slots: [EGGS, oil(8, 15), SALT, PEPPER, req(["chopped-tomatoes"], 200), req(["spices"], 2), opt(["red-pepper"], 80), opt(["red-onion"], 60), opt(["garlic"], 5), opt(["feta"], 20, { min: 0, max: 40 }), opt(TOAST_BREAD, 40), opt(["coriander"], 5)],
    steps: (n) => [
      { text: `${n(6) || n(7) ? `Slice ${the([n(6), n(7)])} and soften ${inFat(n(1))} in a frying pan with a lid over a medium heat for 8 minutes. Stir in` : `Heat ${n(1) ? "the oil in " : ""}a frying pan with a lid and fry`} ${the([n(8) && `crushed ${n(8)}`, "spices (ground cumin, smoked paprika and a pinch of chilli)"])} for 1 minute.`, minutes: n(6) || n(7) ? 9 : 1 },
      { text: `Add the ${n(4)}, ${season(n(2), n(3))} and simmer for 8 minutes, until thick.`, minutes: 8 },
      { text: `Make hollows in the sauce, crack in the ${n(0)}, cover and cook over a low heat for 6–8 minutes, until the whites are set and the yolks still runny.`, minutes: 8 },
      { text: `${sentence([n(9) && `crumble over the ${n(9)}`, n(11) && `scatter with the chopped ${n(11)}`]) || "Serve straight from the pan."}${n(10) ? ` Serve with the ${n(10)}, toasted.` : ""}`, minutes: n(10) ? 3 : undefined },
    ],
  },
  {
    key: "green-shakshuka", title: () => "green shakshuka", summary: "Spinach, courgette and garlic cooked down with eggs nestled in and finished with salty feta.", minutes: 25, meal: ["breakfast", "lunch", "dinner"], cuisine: "Middle Eastern",
    slots: [EGGS, oil(8, 15), SALT, PEPPER, req(["spinach"], 100), opt(["courgette", "green-beans", "peas"], 100), opt(["garlic"], 5), opt(["spring-onions", "red-onion"], 30), req(["spices"], 1), opt(["feta"], 20, { min: 0, max: 40 }), opt(["lemon"], 10), opt(TOAST_BREAD, 40)],
    steps: (n, f) => [
      { text: `${n(5) ? `${f(5) === "courgette" ? `Grate the ${n(5)}` : f(5) === "green-beans" ? `Chop the ${n(5)}` : `Defrost the ${n(5)}`}${n(7) ? ` and slice the ${n(7)}` : ""}. ` : n(7) ? `Slice the ${n(7)}. ` : ""}Fry ${the([n(5), n(7), n(6) && `crushed ${n(6)}`, "spices (ground cumin)"])} ${inFat(n(1))} in a frying pan with a lid for 5 minutes.`, minutes: 5 },
      { text: `Add the ${n(4)} a handful at a time and cook for 2 minutes, until wilted, then ${season(n(2), n(3))}.`, minutes: 2 },
      { text: `Make hollows, crack in the ${n(0)}, cover and cook over a low heat for 6–8 minutes, until the whites are set and the yolks still runny.`, minutes: 8 },
      { text: `${sentence([n(9) && `crumble over the ${n(9)}`, n(10) && `squeeze over the ${n(10)}`]) || "Serve straight from the pan."}${n(11) ? ` Serve with the ${n(11)}, toasted.` : ""}`, minutes: n(11) ? 3 : undefined },
    ],
  },
  {
    key: "huevos-rancheros", title: () => "huevos rancheros", summary: "Fried eggs on warm tortillas with a smoky tomato and bean sauce: the Mexican ranch breakfast.", minutes: 25, meal: ["breakfast", "lunch"], cuisine: "Mexican-style",
    slots: [{ any: ["eggs"], grams: 100, min: 50, max: 150, step: 50 }, { any: ["tortilla-wraps"], grams: 62, min: 62, max: 124, step: 62 }, oil(8, 15), SALT, PEPPER, req(["chopped-tomatoes"], 150), req(["spices"], 2), opt(["kidney-beans"], 60), opt(["red-onion"], 40), opt(["avocado"], 50, { min: 0, max: 80 }), opt(["cheddar", "feta"], 15, { min: 0, max: 30 }), opt(["lime"], 10)],
    steps: (n, f) => [
      { text: `${n(8) ? `Soften the chopped ${n(8)} ${inFat(n(2))} for 5 minutes, then add` : "Warm"} the spices (ground cumin, smoked paprika and chilli powder), the ${n(5)}${n(7) ? ` and the drained ${n(7)}` : ""}${n(8) ? "" : ` in a pan${n(2) ? " with a little of the oil" : ""}`}. ${cap(season(n(3), n(4)))} and simmer for 8 minutes, until thick.`, minutes: n(8) ? 13 : 8 },
      { text: `Warm the ${n(1)} in a dry frying pan for 30 seconds a side and put on plates.`, minutes: 1 },
      { text: `Fry the ${n(0)} in the hot pan${n(2) ? " with a little more oil" : ""} for 3 minutes, until the whites are set and the yolks still runny.`, minutes: 3 },
      { text: `Spoon the sauce over the tortillas and top with the eggs${join([n(9) && `the sliced ${n(9)}`, n(10) && `the ${f(10) === "feta" ? "crumbled" : "grated"} ${n(10)}`]) ? `, ${join([n(9) && `the sliced ${n(9)}`, n(10) && `the ${f(10) === "feta" ? "crumbled" : "grated"} ${n(10)}`])}` : ""}${n(11) ? ` and a squeeze of the ${n(11)}` : ""}.` },
    ],
  },
  {
    key: "breakfast-burrito", title: () => "breakfast burrito", summary: "Scrambled eggs, peppers, beans and cheese rolled up in a toasted tortilla. Breakfast you can carry.", minutes: 20, meal: ["breakfast", "lunch"], cuisine: "Mexican-style",
    slots: [EGGS, { any: ["tortilla-wraps"], grams: 62, min: 62, max: 124, step: 62 }, oil(5, 12), SALT, PEPPER, opt(["red-pepper"], 60), opt(["kidney-beans"], 50), { any: ["cheddar"], grams: 20, min: 10, max: 40 }, opt(["spices"], 1), opt(["spinach"], 30)],
    steps: (n) => [
      n(5) || n(6) || n(9) ? { text: `${n(5) ? `Dice the ${n(5)} and fry ${inFat(n(2))} for 4 minutes${n(6) || n(9) ? `, then add ${the([n(6) && `drained ${n(6)}`, n(9)])} for 1 minute` : ""}` : `Warm ${the([n(6) && `drained ${n(6)}`, n(9)])} in a non-stick pan for 2 minutes`}. Tip out.`, minutes: n(5) ? 5 : 2 } : false,
      scramble(n(0), n(2), n(3), n(4), n(8) && "the spices (smoked paprika)"),
      { text: `Pile the eggs and filling down the middle of the ${n(1)}, scatter over the grated ${n(7)}, fold in the sides and roll up.` },
      { text: "Cook seam-side down in a dry frying pan for 1–2 minutes a side, until golden.", minutes: 3 },
    ],
  },
  {
    key: "avocado-eggs", title: () => "smashed avocado and poached eggs on toast", summary: "Creamy lemony avocado on toast with runny poached eggs and a pinch of chilli.", minutes: 15, meal: ["breakfast", "lunch"],
    slots: [{ any: ["eggs"], grams: 100, min: 50, max: 150, step: 50 }, BREAD, SALT, PEPPER, { any: ["avocado"], grams: 60, min: 40, max: 100 }, opt(["lemon", "lime"], 10), opt(["spices"], 0.5), opt(["tomatoes"], 50)],
    steps: (n) => [
      { text: `Mash the ${n(4)} with ${join([n(5) && `a squeeze of the ${n(5)}`, `a pinch of ${n(2) || "black pepper"}`])}.` },
      { text: `Bring a pan of water to a gentle simmer. Crack in the ${n(0)} one at a time and poach for 3 minutes, until the whites are set and the yolks runny. Lift out with a slotted spoon.`, minutes: 3 },
      toast(n(1)),
      { text: `Spread the avocado on the toast${n(7) ? `, add the sliced ${n(7)}` : ""} and top with the eggs. Finish with ${join([n(3) && `${n(3)}`, n(6) && "a pinch of the spices (chilli flakes)"]) || "a pinch of salt"}.` },
    ],
  },
  {
    key: "turkish-eggs", title: () => "Turkish eggs", summary: "Poached eggs on cool garlicky yoghurt with a sizzling chilli butter, and toast for dipping.", minutes: 15, meal: ["breakfast", "lunch"], cuisine: "Middle Eastern",
    slots: [{ any: ["eggs"], grams: 100, min: 50, max: 150, step: 50 }, { any: ["greek-yogurt-0"], grams: 120, min: 80, max: 200 }, SALT, PEPPER, opt(["garlic"], 3), { any: ["butter"], grams: 8, min: 0, max: 15 }, req(["spices"], 0.5), BREAD, opt(["lemon"], 5)],
    steps: (n) => [
      { text: `Mix the ${n(1)} with ${join([n(4) && `the crushed ${n(4)}`, n(8) && `a squeeze of the ${n(8)}`, `a pinch of ${n(2)}`])}, and spread on a plate.` },
      { text: `Bring a pan of water to a gentle simmer. Crack in the ${n(0)} one at a time and poach for 3 minutes, until the whites are set and the yolks runny.`, minutes: 3 },
      { text: `${n(5) ? `Melt the ${n(5)} in a small pan with` : "Toast"} the spices (smoked paprika and chilli flakes)${n(5) ? " until it foams" : " in a dry pan for 30 seconds"}. Toast the ${n(7)}.`, minutes: 3 },
      { text: `Sit the eggs on the yoghurt, spoon over the spiced ${n(5) || "oil"}`.replace(/the spiced oil$/, "the toasted spices") + `${n(3) ? ` and season with ${n(3)}` : ""}, and serve with the toast.` },
    ],
  },
  {
    key: "frittata-courgette-feta", title: () => "courgette and feta frittata", summary: "Sweet courgette, salty feta and a little lemon in a thick, golden frittata. Good hot or cold.", minutes: 25, meal: ["breakfast", "lunch", "dinner"], cuisine: "Mediterranean",
    slots: [EGGS, oil(8, 15), SALT, PEPPER, req(["courgette"], 100), { any: ["feta"], grams: 25, min: 10, max: 40 }, opt(["red-onion", "spring-onions"], 30), opt(["spinach"], 30), opt(["lemon"], 5), opt(["spices"], 0.5)],
    steps: (n) => [
      { text: `Heat the grill to high. Grate the ${n(4)}${n(6) ? ` and slice the ${n(6)}` : ""}, and fry ${inFat(n(1))} in an ovenproof frying pan for 5 minutes, until soft${n(7) ? `, adding the ${n(7)} to wilt at the end` : ""}.`, minutes: 5 },
      { text: `Beat the ${n(0)}${join([n(8) && `the zest of the ${n(8)}`, n(9) && "the spices (dried mint or oregano)"]) ? ` with ${join([n(8) && `the zest of the ${n(8)}`, n(9) && "the spices (dried mint or oregano)"])}` : ""} and ${season(n(2), n(3))}. Pour over the veg, crumble over the ${n(5)} and cook over a low heat for 6 minutes, until set underneath.`, minutes: 6 },
      { text: "Slide under the grill for 3–4 minutes, until puffed, golden and just set in the middle. Leave for 2 minutes, then cut into wedges.", minutes: 4 },
    ],
  },
  {
    key: "frittata-mushroom-cheddar", title: (n) => `${n(6) ? "mushroom, spinach" : "mushroom"} and cheddar frittata`, summary: "Golden mushrooms, spinach and cheddar baked into a fluffy frittata: a great use-it-up dinner.", minutes: 25, meal: ["breakfast", "lunch", "dinner"],
    slots: [EGGS, oil(8, 15), SALT, PEPPER, req(["mushrooms"], 80), { any: ["cheddar"], grams: 20, min: 10, max: 40 }, opt(["spinach"], 40), opt(["red-onion"], 40), opt(["tomatoes"], 50)],
    steps: (n) => [
      { text: `Heat the grill to high. Slice ${the([n(4), n(7)])} and fry ${inFat(n(1))} in an ovenproof frying pan for 5 minutes, until golden${n(6) ? `, adding the ${n(6)} to wilt at the end` : ""}.`, minutes: 5 },
      { text: `Beat the ${n(0)} and ${season(n(2), n(3))}. Pour over, scatter with ${the([`grated ${n(5)}`, n(8) && `halved ${n(8)}`])} and cook over a low heat for 6 minutes, until set underneath.`, minutes: 6 },
      { text: "Slide under the grill for 3–4 minutes, until puffed, golden and just set in the middle. Leave for 2 minutes, then cut into wedges.", minutes: 4 },
    ],
  },
  {
    key: "frittata-sweet-potato", title: () => "sweet potato and spinach frittata", summary: "Tender sweet potato, spinach and a little feta in a thick frittata. Lunchboxes sorted.", minutes: 35, meal: ["breakfast", "lunch", "dinner"],
    slots: [EGGS, oil(8, 15), SALT, PEPPER, { any: ["sweet-potato"], grams: 150, min: 100, max: 250 }, req(["spinach"], 40), opt(["feta", "cheddar"], 20, { min: 0, max: 40 }), opt(["red-onion"], 40), opt(["spices"], 0.5)],
    steps: (n, f) => [
      { text: `Heat the grill to high. Peel and dice the ${n(4)} into 1 cm cubes${n(7) ? ` and slice the ${n(7)}` : ""}. Fry ${inFat(n(1))} in an ovenproof frying pan with a lid, covered, for 12 minutes, stirring now and then, until the sweet potato is tender. Stir in the ${n(5)} to wilt.`, minutes: 12 },
      { text: `Beat the ${n(0)}${n(8) ? " with the spices (smoked paprika)" : ""} and ${season(n(2), n(3))}. Pour over${n(6) ? `, scatter with the ${f(6) === "feta" ? "crumbled" : "grated"} ${n(6)}` : ""} and cook over a low heat for 6 minutes, until set underneath.`, minutes: 6 },
      { text: "Slide under the grill for 3–4 minutes, until puffed, golden and just set in the middle. Leave for 2 minutes, then cut into wedges.", minutes: 4 },
    ],
  },
  {
    key: "hash", title: (n, f) => `${f(1) === "sweet-potato" ? "sweet potato" : "potato"} breakfast hash with fried eggs`, summary: "Crispy diced potato with peppers and onion, topped with fried eggs: a hearty weekend breakfast.", minutes: 30, meal: ["breakfast", "lunch"],
    slots: [{ any: ["eggs"], grams: 100, min: 50, max: 150, step: 50 }, { any: ["potatoes", "sweet-potato"], grams: 200, min: 100, max: 300 }, oil(10, 20), SALT, PEPPER, opt(["red-pepper"], 80), opt(["red-onion"], 50), opt(["spices"], 1), opt(["spinach"], 40), opt(["cheddar"], 15, { min: 0, max: 30 })],
    steps: (n, f) => [
      { text: `Dice the ${n(1)} into 1 cm cubes and fry ${inFat(n(2))} in a large frying pan with a lid, covered, over a medium heat for ${f(1) === "sweet-potato" ? 12 : 15} minutes, stirring now and then, until tender and golden.`, minutes: f(1) === "sweet-potato" ? 12 : 15 },
      n(5) || n(6) || n(7) ? { text: `Add ${the([n(5) && `diced ${n(5)}`, n(6) && `sliced ${n(6)}`, n(7) && "spices (smoked paprika)"])} and fry for 5 minutes more${n(8) ? `, stirring in the ${n(8)} at the end` : ""}, then ${season(n(3), n(4))}.`, minutes: 5 } : { text: `${cap(season(n(3), n(4)))}${n(8) ? ` and stir in the ${n(8)} to wilt` : ""}.`, minutes: n(8) ? 1 : undefined },
      { text: `Make hollows, crack in the ${n(0)}, cover and cook for 4–5 minutes, until the whites are set and the yolks still runny.${n(9) ? ` Scatter over the grated ${n(9)} to melt.` : ""}`, minutes: 5 },
    ],
  },
  {
    key: "beans-on-toast", title: () => "smoky homemade beans on toast", summary: "Kidney beans in a smoky tomato sauce on toast, with melting cheddar: better than the tin.", minutes: 20, meal: ["breakfast", "lunch"],
    slots: [{ any: ["kidney-beans"], grams: 120, min: 80, max: 220 }, BREAD, oil(5, 12), SALT, PEPPER, req(["chopped-tomatoes"], 120), req(["spices"], 1), opt(["red-onion"], 40), opt(["honey"], 5), opt(["cheddar"], 15, { min: 0, max: 30 }), opt(["eggs"], 50)],
    steps: (n) => [
      { text: `${n(7) ? `Soften the finely chopped ${n(7)} ${inFat(n(2))} for 5 minutes, then add` : "Put"} the drained ${n(0)}, ${n(5)}, the spices (smoked paprika)${n(8) ? ` and the ${n(8)}` : ""}${n(7) ? "" : ` and ${n(2) ? "the oil" : "a splash of water"} in a pan`}. Simmer for 8 minutes, until thick, and ${season(n(3), n(4))}.`, minutes: n(7) ? 13 : 8 },
      n(10) ? { text: `Meanwhile, fry the ${n(10)} in a non-stick pan for 3 minutes, until the whites are set and the yolks runny.`, minutes: 3 } : false,
      toast(n(1)),
      { text: `Spoon the beans over the toast${n(9) ? `, scatter with the grated ${n(9)}` : ""}${n(10) ? ` and top with the eggs` : ""}.` },
    ],
  },
  {
    key: "tofu-scramble", title: () => "tofu scramble on toast", summary: "Crumbled tofu with turmeric, spinach and tomatoes: a golden vegan scramble with plenty of protein.", minutes: 15, meal: ["breakfast", "lunch"],
    slots: [{ any: ["tofu"], grams: 150, min: 100, max: 250 }, BREAD, oil(8, 15), SALT, PEPPER, req(["spices"], 1), opt(["spinach"], 40), opt(["tomatoes"], 60), opt(["spring-onions", "red-onion"], 20), opt(["soy-sauce"], 5)],
    steps: (n) => [
      { text: `Pat the ${n(0)} dry and crumble it into small pieces.${n(8) ? ` Slice the ${n(8)}.` : ""}` },
      { text: `Fry the ${n(0)}${n(8) ? ` and ${n(8)}` : ""} ${inFat(n(2))} over a medium-high heat with the spices (turmeric and smoked paprika) for 6 minutes, until golden in places${n(7) || n(6) ? `, adding ${the([n(7) && `halved ${n(7)}`, n(6)])} for the last 2 minutes` : ""}. ${cap(season(n(3), n(4)))}${n(9) ? ` and a splash of the ${n(9)}` : ""}.`, minutes: 6 },
      toast(n(1)),
      { text: "Pile it onto the toast and serve." },
    ],
  },
  {
    key: "ham-cheese-omelette", title: () => "ham and cheese omelette", summary: "The café classic: strips of ham and melting cheddar folded into a soft omelette.", minutes: 10, meal: ["breakfast", "lunch", "dinner"],
    slots: [EGGS, oil(5, 15), SALT, PEPPER, { any: ["ham"], grams: 50, min: 30, max: 100 }, { any: ["cheddar"], grams: 20, min: 10, max: 40 }, opt(["tomatoes", "mushrooms"], 60), opt(TOAST_BREAD, 40)],
    steps: (n) => [
      { text: `Cut the ${n(4)} into strips${n(6) ? ` and slice the ${n(6)}` : ""}. Fry ${the([n(4), n(6)])} ${inFat(n(1))} in a small non-stick pan over a medium-high heat for 2 minutes, then tip out.`, minutes: 2 },
      omelette(n(0), n(1), n(2), n(3), the([n(4), `grated ${n(5)}`, n(6)])),
      n(7) ? { text: `Serve with the ${n(7)}, toasted.`, minutes: 3 } : { text: "Slide onto a plate and serve straight away." },
    ],
  },
  {
    key: "ham-cheese-toastie", title: () => "ham and cheese toastie", summary: "Golden outside, molten inside: ham and mature cheddar pressed in a frying pan, no toastie maker needed.", minutes: 12, meal: ["breakfast", "lunch"],
    slots: [{ any: ["white-bread", "wholemeal-bread"], grams: 80 }, { any: ["ham"], grams: 60, min: 30, max: 120 }, { any: ["cheddar"], grams: 30, min: 15, max: 50 }, { any: ["butter", "olive-oil"], grams: 5, min: 2, max: 12, step: 1 }, opt(["tomatoes"], 60), opt(["red-onion", "spring-onions"], 20), PEPPER],
    steps: (n) => [
      { text: `Spread the ${n(3)} on one side of each slice of the ${n(0)}. This is the outside.` },
      { text: `Turn half the slices over and layer on the ${n(1)}, the grated ${n(2)}${join([n(4) && `the thinly sliced ${n(4)}`, n(5) && `the thinly sliced ${n(5)}`]) ? `, ${join([n(4) && `the thinly sliced ${n(4)}`, n(5) && `the thinly sliced ${n(5)}`])}` : ""}${n(6) ? ` and a twist of ${n(6)}` : ""}. Close the sandwich.` },
      { text: "Fry in a dry non-stick pan over a medium-low heat for 3–4 minutes a side, pressing down with a spatula, until golden and the cheese has melted.", minutes: 8 },
    ],
  },
  {
    key: "ham-eggs-toast", title: () => "poached eggs and ham on toast", summary: "Runny poached eggs over ham on hot toast, with wilted spinach if you have it.", minutes: 12, meal: ["breakfast", "lunch"],
    slots: [{ any: ["eggs"], grams: 100, min: 50, max: 150, step: 50 }, { any: TOAST_BREAD, grams: 80, min: 40, max: 120, step: 40 }, { any: ["ham"], grams: 60, min: 30, max: 120 }, SALT, PEPPER, opt(["spinach"], 60), opt(["butter"], 5, { min: 0, max: 10 })],
    steps: (n) => [
      n(5) ? { text: `Wilt the ${n(5)} in a non-stick pan for 1 minute, then squeeze dry.`, minutes: 1 } : false,
      { text: `Bring a pan of water to a gentle simmer. Crack in the ${n(0)} one at a time and poach for 3 minutes, until the whites are set and the yolks runny. Lift out with a slotted spoon.`, minutes: 3 },
      { text: `Toast the ${n(1)}${n(6) ? ` and spread with the ${n(6)}` : ""}.`, minutes: 3 },
      { text: `Top the toast with the ${n(2)}${n(5) ? `, the ${n(5)}` : ""} and the eggs, and ${season(n(3), n(4))}.` },
    ],
  },
  {
    key: "baked-beans-toast", title: (n) => `${n(3) ? "cheesy " : ""}beans on toast${n(4) ? " with a fried egg" : ""}`, summary: "The student classic, made a proper meal with melting cheddar and a fried egg on top.", minutes: 10, meal: ["breakfast", "lunch", "dinner"],
    slots: [{ any: ["baked-beans"], grams: 200, min: 120, max: 400 }, { any: TOAST_BREAD, grams: 80, min: 40, max: 120, step: 40 }, SALT, { any: ["cheddar"], grams: 25, min: 0, max: 50, optional: true }, opt(["eggs"], 50, { min: 50, max: 150, step: 50 }), { any: ["butter", "olive-oil"], grams: 5, min: 0, max: 12, step: 1 }, PEPPER],
    steps: (n) => [
      { text: `Warm the ${n(0)} in a small pan over a medium heat for 4 minutes, stirring, until bubbling.`, minutes: 4 },
      n(4) ? { text: `Meanwhile, fry the ${n(4)} in a non-stick pan for 3 minutes, until the whites are set and the yolks still runny.`, minutes: 3 } : false,
      { text: `Toast the ${n(1)}${n(5) ? ` and spread or brush with the ${n(5)}` : ""}.`, minutes: 3 },
      { text: `Spoon the beans over the toast${n(3) ? ` and scatter with the grated ${n(3)}` : ""}. ${n(4) ? "Top with the eggs and " : ""}${n(4) ? season(n(2), n(6)) : cap(season(n(2), n(6)))}.` },
    ],
  },
  {
    key: "beans-jacket", title: (n) => `jacket potato with${n(2) ? " cheese and" : ""} beans`, summary: "A fluffy microwaved jacket piled with hot beans and cheddar: comfort food in a quarter of an hour.", minutes: 15, meal: ["lunch", "dinner"],
    slots: [{ any: ["potatoes"], grams: 300, min: 150, max: 400 }, { any: ["baked-beans"], grams: 200, min: 120, max: 400 }, { any: ["cheddar"], grams: 25, min: 0, max: 50, optional: true }, { any: ["butter"], grams: 5, min: 0, max: 15, optional: true }, SALT, PEPPER, { any: ["tuna-water", "ham", "cottage-cheese"], grams: 80, min: 50, max: 120, optional: true }],
    steps: (n) => [
      { text: `Prick the ${n(0)} all over and microwave on high for 10 minutes, turning halfway, until soft in the middle.`, minutes: 10 },
      { text: `Meanwhile, warm the ${n(1)} in a small pan for 4 minutes, stirring, until bubbling.`, minutes: 4 },
      { text: `Split the potatoes, fluff up the middles${n(3) ? ` with the ${n(3)}` : ""} and ${season(n(4), n(5))}. Pile on the beans${join([n(6) && `the ${n(6)}`, n(2) && `the grated ${n(2)}`]) ? `, then ${join([n(6) && `the ${n(6)}`, n(2) && `the grated ${n(2)}`])}` : ""}.` },
    ],
  },
  {
    key: "beans-breakfast-plate", title: (n) => `eggs, beans${n(3) ? " and mushrooms" : ""} on toast`, summary: "A lighter fry-up: eggs, hot beans and golden mushrooms on toast, all in one go.", minutes: 15, meal: ["breakfast", "lunch"],
    slots: [EGGS, { any: ["baked-beans"], grams: 150, min: 100, max: 300 }, { any: TOAST_BREAD, grams: 40, min: 40, max: 120, step: 40 }, opt(["mushrooms"], 80), oil(6, 15), SALT, PEPPER, opt(["ham"], 40), opt(["tomatoes"], 60)],
    steps: (n) => [
      { text: `Warm the ${n(1)} in a small pan over a low heat for 5 minutes, stirring now and then.`, minutes: 5 },
      n(3) || n(8) ? { text: `Meanwhile, ${join([n(3) && `slice the ${n(3)}`, n(8) && `halve the ${n(8)}`])}, and fry ${inFat(n(4))} over a high heat for 5 minutes, until golden. Push to one side.`, minutes: 5 } : false,
      { text: `Fry the ${n(0)} ${n(3) || n(8) ? "in the same pan" : inFat(n(4))} for 3 minutes, until the whites are set and the yolks still runny, and ${season(n(5), n(6))}.`, minutes: 3 },
      { text: `Toast the ${n(2)} and serve with everything${n(7) ? `, and the ${n(7)}` : ""}.`, minutes: 3 },
    ],
  },
];

export const BREAKFAST_TEMPLATES: Template[] = [...family("oats", OAT_DISHES, dish), ...family("eggs", EGG_DISHES, dish)];
