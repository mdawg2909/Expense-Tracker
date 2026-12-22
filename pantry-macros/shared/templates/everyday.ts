/**
 * Dinners from an ordinary small shop (mince, pasta, rice, bread, cheese, a
 * tin of beans), and low-carb plates where the energy comes from cheese,
 * avocado, nuts and oil instead of rice.
 */
import {
  cap, cookMain, cookStarch, DRY, inFat, join, meanwhile, MINCE, oil, PASTA, PEPPER, POULTRY, prep, rawPrep, SALT, season, sentence, stirFryVeg, the,
  type Cuisine, type Meal, type Name, type Slot, type Steps, type Template,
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
  slots: Slot[];
  steps: (n: Name, f: Name) => Steps;
}
const dish = (d: Dish): Omit<Template, "id"> & { key: string } => ({ meal: ["lunch", "dinner"], cuisine: "British", ...d });

const MEAT: Slot = { any: MINCE, grams: 170, min: 100, max: 280 };
const BREADS = ["white-bread", "wholemeal-bread"];
const SLICES: Slot = { any: BREADS, grams: 80, min: 40, max: 120, step: 40 };
const CARROT = (g = 80): Slot => req(["carrots"], g, { min: 40, max: 200 });
const mince = (n: string, fat: string, onion: string, salt: string, pepper: string) => ({
  text: `Fry the ${n}${onion ? ` and finely chopped ${onion}` : ""} ${inFat(fat)} over a high heat for 8 minutes, breaking it up with a spoon, until browned with no pink left. ${cap(season(salt, pepper))}.`,
  minutes: 8,
});

const SMALL_SHOP: Dish[] = [
  {
    key: "cheeseburger-pasta", title: () => "one-pot cheeseburger pasta", summary: "Everything you like about a cheeseburger, stirred through pasta in a single pan.", minutes: 30, cuisine: "American-style",
    slots: [MEAT, { any: PASTA, ...DRY }, req(["cheddar"], 30, { min: 10, max: 60 }), { any: ["milk-semi"], grams: 100, min: 50, max: 250 }, opt(["red-onion"], 60), opt(["stock-cube"], 5), oil(5, 15), SALT, PEPPER, opt(["spices"], 1), opt(["chopped-tomatoes"], 100)],
    steps: (n) => [
      mince(n(0), n(6), n(4), n(7), n(8)),
      { text: `Stir in ${join([n(9) && "the spices (smoked paprika)", `the ${n(3)}`, n(10) && `the ${n(10)}`, n(5) ? `300 ml of water with the ${n(5)} crumbled in` : "300 ml of water"])}.` },
      { text: `Break in the ${n(1)}, cover and simmer for 12 minutes, stirring now and then, until the pasta is tender and the sauce is glossy. Add a splash of water if it dries out.`, minutes: 12 },
      { text: `Take off the heat and stir in the grated ${n(2)} until it melts.` },
    ],
  },
  {
    key: "cowboy-beans", title: (n) => `cowboy beans and ${n(0).split(" ")[0]} with rice`, summary: "Smoky mince simmered with a tin of baked beans, over rice. Cheap, filling and better the next day.", minutes: 30, cuisine: "American-style",
    slots: [MEAT, req(["baked-beans"], 200, { min: 100, max: 400 }), { any: ["basmati-rice"], ...DRY }, req(["spices"], 2), opt(["red-onion"], 60), opt(["carrots"], 60), oil(5, 15), SALT, PEPPER, opt(["cheddar"], 15, { min: 0, max: 40 })],
    steps: (n, f) => [
      cookStarch(f(2), n(2), n(7)),
      meanwhile(mince(n(0), n(6), n(4), n(7), n(8))),
      { text: `Stir in ${join([n(5) && `the grated ${n(5)}`, "the spices (smoked paprika and chilli powder)"])} for 1 minute, then add the ${n(1)} and a splash of water and simmer for 6 minutes, until thick.`, minutes: 7 },
      { text: `Spoon over the rice${n(9) ? ` and scatter with the grated ${n(9)}` : ""}.` },
    ],
  },
  {
    key: "keema-rice", title: (n) => `one-pan ${n(0).split(" ")[0]} keema rice`, summary: "Spiced mince and rice cooked together, with sweet carrot through it. One pan to wash.", minutes: 35, cuisine: "Indian-style",
    slots: [MEAT, { any: ["basmati-rice"], ...DRY }, req(["spices"], 4), CARROT(), opt(["red-onion"], 80), opt(["peas"], 60), opt(["garlic"], 6), opt(["stock-cube"], 5), oil(5, 15), SALT, PEPPER, opt(["greek-yogurt-0"], 50)],
    steps: (n) => [
      mince(n(0), n(8), n(4), n(9), n(10)),
      { text: `Stir in ${join(["the spices (garam masala, ground cumin and turmeric)", n(6) && `the crushed ${n(6)}`])} and the grated ${n(3)} for 2 minutes.`, minutes: 2 },
      { text: `Rinse the ${n(1)} and stir it in with twice its volume of water${n(7) ? ` and the crumbled ${n(7)}` : ""}. Cover and simmer for 12 minutes, until the rice is tender and the water has gone.`, minutes: 12 },
      { text: `${n(5) ? `Scatter in the ${n(5)}, put the lid back` : "Keep the lid on"} and leave off the heat for 5 minutes, then fork through${n(11) ? ` and serve with the ${n(11)}` : ""}.`, minutes: 5 },
    ],
  },
  {
    key: "patty-melt", title: (n) => `${n(0).split(" ")[0]} patty melt`, summary: "The diner classic: a thin burger, soft onions and melting cheddar between slices of griddled bread.", minutes: 25, cuisine: "American-style",
    slots: [{ ...MEAT, grams: 150, max: 220 }, req(BREADS, 80), req(["cheddar"], 25, { min: 10, max: 50 }), req(["red-onion"], 100), oil(6, 15), SALT, PEPPER, opt(["tomatoes", "lettuce"], 50)],
    steps: (n) => [
      { text: `Slice the ${n(3)} and soften ${inFat(n(4))} over a medium heat for 8 minutes, until golden and sweet. Tip out.`, minutes: 8 },
      { text: `Shape the ${n(0)} into thin patties the size of the bread and ${season(n(5), n(6))}. Fry over a high heat for 3 minutes a side, until browned with no pink in the middle.`, minutes: 6 },
      { text: `Layer the patties, onions and grated ${n(2)} between slices of the ${n(1)}. Toast in the same pan over a medium heat for 2 minutes a side, pressing down, until the cheese melts.`, minutes: 4 },
      { text: n(7) ? `Cut in half and serve with the sliced ${n(7)}.` : "Cut in half and eat hot." },
    ],
  },
  {
    key: "mince-toast", title: () => "savoury mince on toast", summary: "Proper gravy-rich mince with carrots, piled on thick toast. An old favourite for good reason.", minutes: 30,
    slots: [MEAT, SLICES, CARROT(), opt(["red-onion"], 80), req(["stock-cube"], 5), oil(5, 15), SALT, PEPPER, opt(["peas"], 60), opt(["spices"], 1)],
    steps: (n, f) => [
      mince(n(0), n(5), n(3), n(6), n(7)),
      { text: `Add ${join([`the finely diced ${n(2)}`, n(9) && "the spices (dried thyme or mixed herbs)", `250 ml of boiling water with the ${n(4)} crumbled in`])}. Simmer for 12 minutes, until the carrots are tender and the gravy is thick${n(8) ? `, adding the ${n(8)} for the last 3 minutes` : ""}.`, minutes: 12 },
      cookStarch(f(1), n(1)),
      { text: "Pile the mince onto the toast and spoon over the gravy." },
    ],
  },
  {
    key: "ragu-bianco", title: (n) => `white ragù with ${n(1)}`, summary: "Bolognese without the tomatoes: mince, carrot and onion cooked down in milk and stock until rich.", minutes: 40, cuisine: "Italian",
    slots: [MEAT, { any: PASTA, ...DRY }, { any: ["milk-semi"], grams: 150, min: 80, max: 250 }, CARROT(60), req(["red-onion"], 60), req(["stock-cube"], 5), oil(8, 20), SALT, PEPPER, opt(["garlic"], 5), opt(["parmesan", "cheddar"], 10, { min: 0, max: 25 }), opt(["spices"], 0.5)],
    steps: (n, f) => [
      { text: `Finely chop ${the([n(3), n(4)])} and soften ${inFat(n(6))} for 6 minutes${n(9) ? `, adding the crushed ${n(9)} at the end` : ""}.`, minutes: 6 },
      { text: `Add the ${n(0)} and fry over a high heat for 8 minutes, breaking it up, until browned with no pink left. ${cap(season(n(7), n(8)))}.`, minutes: 8 },
      { text: `Pour in the ${n(2)} and 150 ml of water with the ${n(5)} crumbled in${n(11) ? ", add the spices (dried rosemary or thyme)" : ""} and simmer for 15 minutes, until thick.`, minutes: 15 },
      meanwhile(cookStarch(f(1), n(1), n(7))),
      { text: `Toss the ${n(1)} through the sauce with a splash of its water${n(10) ? `, and grate over the ${n(10)}` : ""}.` },
    ],
  },
  {
    key: "ham-cheese-pasta", title: (n) => `creamy ham and cheese ${n(1)}`, summary: "A quick stovetop cheese sauce with strips of ham: the midweek pasta everyone asks for again.", minutes: 20,
    slots: [req(["ham"], 90, { min: 50, max: 120 }), { any: PASTA, ...DRY }, req(["cheddar"], 40, { min: 20, max: 60 }), { any: ["milk-semi"], grams: 150, min: 80, max: 300 }, opt(["peas", "broccoli", "sweetcorn"], 80), opt(["red-onion"], 50), oil(3, 12), SALT, PEPPER, opt(["cottage-cheese", "cream-cheese-light"], 60)],
    steps: (n, f) => [
      cookStarch(f(1), n(1), n(7)),
      { text: `Meanwhile, ${n(5) ? `soften the finely chopped ${n(5)} ${inFat(n(6))} for 5 minutes, then add` : `warm ${inFat(n(6))}`} the ${n(0)}, cut into strips, for 2 minutes.`, minutes: n(5) ? 7 : 2 },
      n(4) ? { text: `${f(4) === "broccoli" ? `Cut the ${n(4)} into small florets and add` : `Add the ${n(4)}`} to the pan with a splash of water, cover and steam for 4 minutes.`.replace("and add to", "and add them to"), minutes: 4 } : false,
      { text: `Pour in the ${n(3)}${n(9) ? ` and stir in the ${n(9)}` : ""}, bring just to a simmer for 2 minutes, then take off the heat and melt in the grated ${n(2)}.`, minutes: 2 },
      { text: `Toss in the ${n(1)} with a splash of its water until glossy, and ${season(n(7), n(8))}.` },
    ],
  },
  {
    key: "ham-fried-rice", title: () => "ham fried rice", summary: "Better than a takeaway: rice fried hot with ham and carrot, with egg through it if you have some.", minutes: 25, cuisine: "East Asian-style",
    slots: [req(["ham"], 90, { min: 50, max: 120 }), { any: ["basmati-rice"], ...DRY }, CARROT(60), opt(["eggs"], 100, { min: 50, max: 150, step: 50 }), opt(["red-onion", "spring-onions"], 40), opt(["peas", "sweetcorn"], 60), oil(8, 20), SALT, PEPPER, opt(["soy-sauce"], 12), opt(["garlic"], 5)],
    steps: (n, f) => [
      { ...cookStarch(f(1), n(1), n(7)), text: `Rinse the ${n(1)}, then boil it in plenty of ${n(7) ? "salted " : ""}water for 10 minutes, until just tender. Drain well and spread on a plate to steam dry.`, minutes: 10 },
      { text: `Meanwhile, ${join([`grate the ${n(2)}`, n(4) && `slice the ${n(4)}`, `dice the ${n(0)}`])}. Fry them ${inFat(n(6))} over a high heat${n(10) ? ` with the crushed ${n(10)}` : ""} for 4 minutes, until golden at the edges.`, minutes: 4 },
      n(3) ? { text: `Push everything to one side, crack in the ${n(3)} and scramble for 1–2 minutes, until set.`, minutes: 2 } : false,
      { text: `Tip in the rice${n(5) ? ` and the ${n(5)}` : ""} and fry for 3 minutes, tossing. Finish with ${join([n(9) && `the ${n(9)}`, n(8)]) || "a little more salt"}.`, minutes: 3 },
    ],
  },
  {
    key: "beans-pasta", title: (n, f) => `cheesy bean ${n(1)}${f(4) === "ham" ? " with ham" : f(4) ? " with tuna" : ""}`, summary: "A store-cupboard rescue: baked beans make an instant smoky tomato sauce for pasta.", minutes: 20,
    slots: [req(["baked-beans"], 200, { min: 100, max: 400 }), { any: PASTA, ...DRY }, req(["cheddar"], 30, { min: 10, max: 60 }), opt(["red-onion"], 60), opt(["ham", "tuna-water"], 80, { min: 50, max: 120 }), oil(4, 12), SALT, PEPPER, opt(["spices"], 1), opt(["spinach", "peas"], 60)],
    steps: (n, f) => [
      cookStarch(f(1), n(1), n(6)),
      { text: `Meanwhile, ${n(3) ? `soften the chopped ${n(3)} ${inFat(n(5))} for 5 minutes, then add` : `heat ${n(5) ? `the ${n(5)}` : "a non-stick pan"} and add`} ${the([n(4), n(0), n(8) && "spices (smoked paprika)"])}. Simmer for 4 minutes${n(9) ? `, stirring in the ${n(9)} at the end` : ""}.`, minutes: n(3) ? 9 : 4 },
      { text: `Toss in the ${n(1)} and most of the grated ${n(2)}, loosen with a splash of the pasta water, and ${season(n(6), n(7))}. Scatter over the rest of the ${n(2)}.` },
    ],
  },
];

// ---------------------------------------------------------------------------
// Low carb

const MAIN = (any = POULTRY): Slot => ({ any, grams: 180, min: 100, max: 250 });
const AVO: Slot = { any: ["avocado"], grams: 80, min: 40, max: 150 };
const CHED: Slot = opt(["cheddar"], 25, { min: 0, max: 50 });
const veg = (any: string[], grams = 100, max = 200): Slot => ({ any, grams, min: 40, max });
const dressed = (oilName: string, sharp: string, salt: string, pepper: string) =>
  `Dress with ${join([oilName && `the ${oilName === "oil" ? "rest of the oil" : oilName}`, sharp && `the ${sharp} juice`]) || "a splash of water"} and ${season(salt, pepper)}.`;

const LOW_CARB: Dish[] = [
  {
    key: "avocado-salad", title: (n) => `chopped chicken${n(5) ? ", avocado and cheddar" : " and avocado"} salad`, summary: "Warm golden chicken over a crunchy chopped salad with creamy avocado: filling, with no bread needed.", minutes: 20, cuisine: "American-style",
    slots: [MAIN(), AVO, req(["lettuce", "spinach"], 60), veg(["tomatoes"], 120, 250), veg(["cucumber", "red-pepper", "carrots"], 100, 150), CHED, oil(14, 25), opt(["lemon", "lime"], 15), SALT, PEPPER, veg(["red-onion"], 40, 120)],
    steps: (n, f) => [
      cookMain(f(0), n(0), n(6) && "first half of the oil", "", n(8), n(9)),
      { text: `${rawPrep([f(3), n(3)], [f(4), n(4)], [f(1), n(1)], [f(10), n(10)])} Toss with the ${n(2)} in a big bowl.` },
      { text: `${dressed(n(6), n(7), n(8), n(9))} Top with the chicken${n(5) ? ` and the grated ${n(5)}` : ""}.` },
    ],
  },
  {
    key: "mushroom-chicken", title: (n) => `creamy ${n(9) ? "garlic " : ""}mushroom chicken`, summary: "Golden chicken and mushrooms in a garlicky soft cheese sauce, with greens instead of pasta.", minutes: 25, cuisine: "French-style",
    slots: [MAIN(), req(["mushrooms"], 150), { any: ["cream-cheese-light"], grams: 50, min: 20, max: 80 }, veg(["green-beans", "broccoli", "peas"], 120), veg(["red-onion"], 80, 150), oil(15, 25), SALT, PEPPER, opt(["butter"], 10, { min: 0, max: 25 }), opt(["garlic"], 6), opt(["parmesan", "cheddar"], 15, { min: 0, max: 25 }), opt(["spinach"], 50)],
    steps: (n, f) => [
      cookMain(f(0), n(0), n(5), "", n(6), n(7)),
      { text: `Slice ${the([n(1), n(4)])}. Add to the pan${n(8) ? ` with the ${n(8)}` : ""} and fry for 7 minutes, until golden${n(9) ? `, adding the crushed ${n(9)} for the last minute` : ""}.`, minutes: 7 },
      { text: `Stir in the ${n(2)} with 100 ml of water and bubble for 2 minutes, until creamy${n(11) ? `, then wilt in the ${n(11)}` : ""}${n(10) ? `. Grate over the ${n(10)}` : ""}.`, minutes: 2 },
      meanwhile(steam(f(3), n(3))),
      { text: "Serve the chicken and sauce over the greens." },
    ],
  },
  {
    key: "caprese-chicken", title: (n) => `pesto caprese chicken with ${n(4)}`, summary: "Chicken under melting mozzarella, blistered tomatoes and pesto, with sweet fried vegetables.", minutes: 30, cuisine: "Italian",
    slots: [MAIN(), { any: ["mozzarella"], grams: 40, min: 20, max: 80 }, { any: ["pesto"], grams: 20, min: 10, max: 30 }, veg(["tomatoes"], 150, 250), veg(["courgette", "red-pepper"], 150, 250), oil(12, 25), SALT, PEPPER, opt(["garlic"], 5), veg(["red-onion"], 60, 150)],
    steps: (n, f) => [
      { text: `${prep([f(4), n(4)], [f(9), n(9)])} Fry them ${inFat(n(5))} in a wide pan with a lid over a high heat for 6 minutes, until golden${n(8) ? `, adding the crushed ${n(8)} at the end` : ""}. Tip out.`, minutes: 6 },
      cookMain(f(0), n(0), n(5) && "same oil", "", n(6), n(7)),
      { text: `Add the halved ${n(3)} for 3 minutes, until they start to burst. Dot over the torn ${n(1)}, cover and leave for 2 minutes to melt.`, minutes: 5 },
      { text: `Spoon over the ${n(2)} and serve with the ${n(4)}.` },
    ],
  },
  {
    key: "burger-bowl", title: (n) => `${n(0).split(" ")[0]} burger bowl`, summary: "A cheeseburger with everything but the bun: seasoned mince, cheddar, tomato and crisp lettuce.", minutes: 20, cuisine: "American-style",
    slots: [{ any: MINCE, grams: 200, min: 120, max: 280 }, req(["lettuce"], 100), veg(["tomatoes"], 120, 250), { any: ["cheddar"], grams: 30, min: 10, max: 60 }, veg(["red-onion"], 80, 150), oil(8, 25), SALT, PEPPER, opt(["avocado"], 60, { min: 0, max: 120 }), opt(["cucumber"], 80), opt(["greek-yogurt-0"], 40), opt(["spices"], 1), veg(["carrots", "red-pepper"], 60, 200)],
    steps: (n, f) => [
      { text: `Fry the ${n(0)} ${inFat(n(5))} over a high heat for 8 minutes, breaking it up with a spoon, until browned with no pink left. ${n(11) ? "Stir in the spices (smoked paprika) and " : ""}${n(11) ? season(n(6), n(7)) : cap(season(n(6), n(7)))}.`, minutes: 8 },
      { text: rawPrep([f(1), n(1)], [f(2), n(2)], [f(4), n(4)], [f(9), n(9)], [f(8), n(8)], [f(12), n(12)]) },
      { text: `Pile the salad into a bowl, spoon over the hot mince and scatter with the grated ${n(3)}${n(10) ? `. Finish with the ${n(10)}` : ""}.` },
    ],
  },
  {
    key: "satay-greens", title: (n, f) => `${f(0) === "tofu" ? "tofu" : "chicken"} satay with greens`, summary: "Rich peanut and coconut sauce over crunchy vegetables, so you won't miss the rice.", minutes: 25, cuisine: "East Asian-style",
    slots: [MAIN([...POULTRY, "tofu"]), { any: ["peanut-butter"], grams: 25, min: 10, max: 40 }, { any: ["coconut-milk-light"], grams: 100, min: 50, max: 200 }, veg(["broccoli", "green-beans"], 120), veg(["red-pepper", "carrots"], 80), oil(10, 25), req(["soy-sauce"], 15), { ...PEPPER, optional: false }, opt(["garlic"], 5), opt(["lime", "lemon"], 15), opt(["spices"], 0.5), opt(["cashews"], 10, { min: 0, max: 30 })],
    steps: (n, f) => [
      cookMain(f(0), n(0), n(5), "", "", n(7)),
      stirFryVeg([[f(3), n(3)], [f(4), n(4)]]),
      { text: `Whisk ${the([n(1), n(2), n(6), n(8) && `crushed ${n(8)}`, n(10) && "spices (chilli flakes)"])} until smooth. Pour into the pan and bubble for 2 minutes, until it coats everything.`, minutes: 2 },
      { text: join([n(9) && `squeeze over the ${n(9)}`, n(11) && `scatter with the chopped ${n(11)}`]) ? `${cap(join([n(9) && `squeeze over the ${n(9)}`, n(11) && `scatter with the chopped ${n(11)}`]))}.` : "Serve straight from the pan." },
    ],
  },
  {
    key: "butter-chicken-cauli", title: () => "butter chicken with cauliflower rice", summary: "The curry house favourite in a buttery tomato sauce, with quick cauliflower rice.", minutes: 35, cuisine: "Indian-style",
    slots: [MAIN(), { any: ["butter"], grams: 15, min: 5, max: 25 }, { any: ["chopped-tomatoes"], grams: 150, min: 80, max: 250 }, req(["cauliflower"], 180), req(["spices"], 4), SALT, oil(8, 25), PEPPER, opt(["greek-yogurt-0"], 40), opt(["garlic"], 6), opt(["ginger"], 5), opt(["cashews"], 15, { min: 0, max: 30 }), opt(["red-onion"], 60)],
    steps: (n, f) => [
      cookMain(f(0), n(0), n(6), "", n(5), n(7)),
      { text: `${n(12) ? `Add the finely chopped ${n(12)} and soften for 5 minutes. ` : ""}Melt in the ${n(1)} with ${join(["the spices (garam masala, ground cumin, paprika and turmeric)", n(9) && `the crushed ${n(9)}`, n(10) && `the grated ${n(10)}`])} for 1 minute.`, minutes: n(12) ? 6 : 1 },
      { text: `Add the ${n(2)} and simmer for 8 minutes, until thick.${n(8) ? ` Take off the heat and stir in the ${n(8)}.` : ""}`, minutes: 8 },
      meanwhile(cookStarch(f(3), n(3), n(5))),
      { text: `Serve the curry over the cauliflower${n(11) ? `, scattered with the ${n(11)}` : ""}.` },
    ],
  },
  {
    key: "fajita-salad", title: () => "chicken fajita bowl with avocado", summary: "Smoky chicken, charred peppers and avocado over crisp leaves, with cheddar melting on top.", minutes: 25, cuisine: "Mexican-style",
    slots: [MAIN(), veg(["red-pepper"], 140, 250), veg(["red-onion"], 80, 150), AVO, req(["lettuce", "spinach"], 60), req(["spices"], 3), oil(12, 25), SALT, PEPPER, CHED, opt(["lime", "lemon"], 15), opt(["greek-yogurt-0"], 40)],
    steps: (n, f) => [
      cookMain(f(0), n(0), n(6), "the spices (ground cumin, smoked paprika and chilli powder)", n(7), n(8)),
      stirFryVeg([[f(1), n(1)], [f(2), n(2)]]),
      { text: `Pile the ${n(4)} into a bowl and top with the chicken and vegetables. Slice over the ${n(3)}${n(9) ? ` and scatter with the grated ${n(9)}` : ""}.` },
      { text: sentence([n(10) && `squeeze over the ${n(10)}`, n(11) && `spoon on the ${n(11)}`]) || "Serve while the chicken is hot." },
    ],
  },
  {
    key: "loaded-eggs", title: () => "loaded ham, egg and avocado plate", summary: "A big savoury breakfast: fried eggs, ham and avocado with golden mushrooms and tomatoes.", minutes: 15, meal: ["breakfast", "lunch"],
    slots: [{ any: ["eggs"], grams: 150, min: 100, max: 200, step: 50 }, { any: ["ham"], grams: 90, min: 40, max: 120 }, { any: ["avocado"], grams: 50, min: 40, max: 120 }, veg(["tomatoes"], 150, 250), req(["mushrooms"], 100), oil(5, 15), SALT, PEPPER, opt(["cheddar", "feta"], 25, { min: 0, max: 50 }), opt(["cottage-cheese"], 100, { min: 0, max: 200 }), opt(["spinach"], 60), { ...veg(["red-onion"], 50, 120), optional: true }],
    steps: (n, f) => [
      { text: `Slice ${the([n(4), n(11)])} and halve the ${n(3)}. Fry ${inFat(n(5))} over a high heat for 5 minutes, until golden${n(10) ? `, wilting in the ${n(10)} at the end` : ""}. Push to one side.`, minutes: 5 },
      { text: `Crack in the ${n(0)}, turn the heat down and fry for 3–4 minutes, until the whites are set and the yolks still runny. ${cap(season(n(6), n(7)))}.`, minutes: 4 },
      { text: `Serve with ${the([n(1), `sliced ${n(2)}`, n(8) && `${f(8) === "feta" ? "crumbled" : "grated"} ${n(8)}`, n(9)])}.` },
    ],
  },
  {
    key: "greek-chicken-salad", title: () => "warm Greek chicken salad", summary: "Oregano chicken over tomatoes, cucumber and red onion, with plenty of feta and olive oil.", minutes: 20, cuisine: "Greek-style",
    slots: [MAIN(), { any: ["feta"], grams: 40, min: 20, max: 60 }, veg(["tomatoes"], 180, 250), veg(["cucumber"], 100, 150), veg(["red-onion"], 80, 150), oil(18, 25), SALT, PEPPER, opt(["spices"], 1), opt(["lemon"], 15), opt(["greek-yogurt-0"], 40), opt(["lettuce", "spinach"], 50), opt(["avocado"], 50, { min: 0, max: 100 })],
    steps: (n, f) => [
      cookMain(f(0), n(0), n(5) && "first half of the oil", n(8) && "the spices (dried oregano)", n(6), n(7)),
      { text: `${rawPrep([f(2), n(2)], [f(3), n(3)], [f(4), n(4)], [f(12), n(12)])} Toss${n(11) ? ` with the ${n(11)}` : ""} in a big bowl.` },
      { text: `${dressed(n(5), n(9), n(6), n(7))} Top with the chicken and the crumbled ${n(1)}${n(10) ? `, and spoon on the ${n(10)}` : ""}.` },
    ],
  },
  {
    key: "cashew-stir-fry", title: (n, f) => `${f(0) === "tofu" ? "tofu" : "chicken"} and cashew stir-fry with extra greens`, summary: "Plenty of vegetables and toasted cashews in a savoury soy and ginger glaze.", minutes: 20, cuisine: "East Asian-style",
    slots: [MAIN([...POULTRY, "tofu"]), { any: ["cashews"], grams: 25, min: 10, max: 30 }, veg(["broccoli", "green-beans"], 100), veg(["red-pepper", "carrots"], 80), oil(15, 25), req(["soy-sauce"], 18), { ...PEPPER, optional: false }, opt(["garlic"], 6), opt(["ginger"], 5), opt(["spring-onions"], 20), opt(["peanut-butter"], 10, { min: 0, max: 30 }), opt(["mushrooms"], 80)],
    steps: (n, f) => [
      { text: `Brown the ${n(1)} in a dry wok over a medium heat for 2 minutes, until golden. Tip out.`, minutes: 2 },
      cookMain(f(0), n(0), n(4), "", "", n(6)),
      stirFryVeg([[f(2), n(2)], [f(3), n(3)], [f(11), n(11)]]),
      { text: `Add ${the([n(5), n(7) && `crushed ${n(7)}`, n(8) && `grated ${n(8)}`, n(10)])} and 2 tablespoons of water and toss for 1 minute, until glossy.`, minutes: 1 },
      { text: `Scatter over the ${n(1)}${n(9) ? ` and the sliced ${n(9)}` : ""}.` },
    ],
  },
];

function steam(id: string, name: string) {
  const cut = id === "broccoli" ? `cut the ${name} into florets and steam` : id === "green-beans" ? `trim the ${name} and steam` : `cook the ${name}`;
  return { text: `${cap(cut)} in a covered pan with a splash of water for 4 minutes, until just tender.`, minutes: 4 };
}

export const EVERYDAY_TEMPLATES: Template[] = [...SMALL_SHOP, ...LOW_CARB].map((d) => {
  // each is its own kind of dish, not a variant of one
  const { key, ...t } = dish(d);
  return { id: key, ...t };
});
