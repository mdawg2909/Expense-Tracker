/**
 * Pasta: creamy, tomatoey, baked and cold. The pasta boils while the sauce
 * comes together; a splash of its water makes the sauce cling.
 */
import type { RecipeStep } from "../types";
import {
  brownMince, cookStarch, DRY, family, inFat, join, meanwhile, oil, parboilPasta, PASTA, PEPPER, pieces, prep, SALT, season, sentence, shift, the,
  type Cuisine, type Name, type Slot, type Steps, type Template,
} from "./kit";

interface Dish {
  key: string;
  title: (n: Name, m: Name) => string;
  summary: string;
  cuisine?: Cuisine;
  meal?: Template["meal"];
  minutes?: number;
  protein: Slot;
  slots: Slot[];
  steps: (n: Name, f: Name, m: Name) => Steps;
}

const CHICKEN: Slot = { any: ["chicken-breast", "chicken-thigh"], grams: 150, min: 100, max: 230 };
const opt = (any: string[], grams: number, extra: Partial<Slot> = {}): Slot => ({ any, grams, optional: true, ...extra });
const req = (any: string[], grams: number, extra: Partial<Slot> = {}): Slot => ({ any, grams, ...extra });
const CHEESE = (any = ["parmesan"], g = 10, max = 20): Slot => opt(any, g, { min: 0, max });
const SOFT = (g = 40): Slot => req(["cream-cheese-light"], g, { min: 20, max: 60 });
const toms = (n: string) => (n === "tomatoes" ? "chopped fresh tomatoes" : n);
const B = 6;

/** 0 protein, 1 pasta, 2 oil, 3 salt, 4 black pepper, 5 garlic, then the dish's own slots. */
function dish(d: Dish): Omit<Template, "id"> & { key: string } {
  return {
    key: d.key,
    title: (n) => d.title(n, shift(n, B)),
    summary: d.summary,
    minutes: d.minutes ?? 25,
    meal: d.meal ?? ["lunch", "dinner"],
    cuisine: d.cuisine ?? "Italian",
    slots: [d.protein, { any: PASTA, ...DRY }, oil(10, 25), SALT, PEPPER, opt(["garlic"], 6), ...d.slots],
    steps: (n, f) => d.steps(n, f, shift(n, B)),
  };
}

/** The usual opening: pasta on, chicken seasoned and fried alongside. */
const open = (n: Name, f: Name): RecipeStep[] => [cookStarch(f(1), n(1), n(3)), meanwhile(pieces(f(0), n(0), n(2), season(n(3), n(4))))];
/** Garlic into the pan for a minute, if there is garlic. */
const garlic = (n: Name, what = "") => join([n(5) && `the crushed ${n(5)}`, what]);
const toss = (n: Name, extra = "") => `Toss the ${n(1)} through the sauce with a splash of the pasta water${extra}, and season with ${join([n(3), n(4)])} to taste.`;

const CHICKEN_PASTA: Dish[] = [
  {
    key: "creamy-mushroom", title: (n) => `creamy chicken and mushroom ${n(1)}`, summary: "Chicken and golden mushrooms in a garlicky sauce made creamy with light soft cheese.",
    protein: CHICKEN, slots: [req(["mushrooms"], 120), SOFT(), opt(["stock-cube"], 5), opt(["spinach"], 50), CHEESE()],
    steps: (n, f, m) => [
      ...open(n, f),
      { text: `Add ${the([`sliced ${m(0)}`, n(5) && `crushed ${n(5)}`])} to the pan and fry for 5 minutes, until golden.`, minutes: 5 },
      { text: `Stir in the ${m(1)} with ${m(2) ? `the ${m(2)} crumbled into ` : ""}100 ml of the pasta water and bubble for 2 minutes${m(3) ? `, then stir in the ${m(3)} until it wilts` : ""}.`, minutes: 2 },
      { text: toss(n, m(4) ? `, then grate over the ${m(4)}` : "") },
    ],
  },
  {
    key: "pesto", title: (n) => `chicken pesto ${n(1)}`, summary: "The ten-minute favourite: pesto, chicken and juicy tomatoes tossed through hot pasta.",
    protein: CHICKEN, slots: [req(["pesto"], 20, { min: 10, max: 30, step: 5 }), opt(["tomatoes"], 80), opt(["spinach"], 40), CHEESE()],
    steps: (n, f, m) => [
      ...open(n, f),
      { text: `Add ${the([m(1) && `halved ${m(1)}`, n(5) && `crushed ${n(5)}`, m(2)]) || `a splash of the pasta water`} and cook for 2 minutes${m(1) || m(2) ? ", until softened" : ""}.`, minutes: 2 },
      { text: `Take off the heat and toss in the ${n(1)} with the ${m(0)} and a splash of the pasta water${m(3) ? `. Grate over the ${m(3)}` : ""}, and season with ${join([n(3), n(4)])}.` },
    ],
  },
  {
    key: "bake", title: (n, m) => `chicken ${n(1)} bake${m(1) === "mozzarella" ? " with mozzarella" : ""}`, summary: "Tomato, chicken and pasta under bubbling cheese. Make a double batch for lunches.",
    protein: CHICKEN, minutes: 40, meal: ["dinner"],
    slots: [req(["chopped-tomatoes"], 200), req(["mozzarella", "cheddar"], 35, { min: 15, max: 60 }), opt(["red-onion"], 60), opt(["spinach"], 50), opt(["spices"], 1)],
    steps: (n, f, m) => [
      { text: "Heat the oven to 200°C (180°C fan)." },
      parboilPasta(f(1), n(1)),
      meanwhile(pieces(f(0), n(0), n(2), season(n(3), n(4)))),
      { text: `Add ${the([m(2) && `diced ${m(2)}`, n(5) && `crushed ${n(5)}`, m(4) && "spices (dried oregano)"]) || `the ${m(0)}`} ${m(2) || n(5) || m(4) ? `and cook for 2 minutes, then add the ${m(0)}` : ""} and simmer for 5 minutes${m(3) ? `, stirring in the ${m(3)} at the end` : ""}.`.replace(/\s+and simmer/, " and simmer"), minutes: 7 },
      { text: `Mix in the drained ${n(1)}, tip into an ovenproof dish, scatter over the ${m(1)} and bake for 15 minutes, until bubbling and golden.`, minutes: 15 },
    ],
  },
  {
    key: "cajun", title: (n) => `creamy Cajun chicken ${n(1)}`, summary: "Smoky Cajun chicken and peppers in a creamy sauce: big flavour, little effort.", cuisine: "American-style",
    protein: CHICKEN, slots: [req(["spices"], 4), SOFT(), opt(["red-pepper"], 80), opt(["red-onion"], 50), CHEESE()],
    steps: (n, f, m) => [
      cookStarch(f(1), n(1), n(3)),
      meanwhile(pieces(f(0), n(0), n(2), `toss with the spices (smoked paprika, dried oregano, ground cumin and cayenne), and ${season(n(3), n(4))}`)),
      !!(m(2) || m(3) || n(5)) && { text: `Add ${the([m(2) && `sliced ${m(2)}`, m(3) && `sliced ${m(3)}`, n(5) && `crushed ${n(5)}`])} and fry for 4 minutes.`, minutes: 4 },
      { text: `Stir in the ${m(1)} with 100 ml of the pasta water and bubble for 2 minutes, until creamy.`, minutes: 2 },
      { text: toss(n, m(4) ? ` and the grated ${m(4)}` : "") },
    ],
  },
  {
    key: "arrabbiata", title: (n) => `chicken arrabbiata ${n(1)}`, summary: "A fiery tomato and chilli sauce with chicken. Simple, quick and properly punchy.",
    protein: CHICKEN, slots: [req(["chopped-tomatoes"], 200), req(["spices"], 1), CHEESE()],
    steps: (n, f, m) => [
      ...open(n, f),
      { text: `Add ${the([n(5) && `crushed ${n(5)}`, "spices (a good pinch of chilli flakes)"])} for 1 minute, then the ${m(0)}, and simmer for 8 minutes until thick.`, minutes: 9 },
      { text: toss(n, m(2) ? ` and finish with the grated ${m(2)}` : "") },
    ],
  },
  {
    key: "carbonara", title: (n) => `chicken carbonara`, summary: "Silky without cream: egg and parmesan tossed off the heat into hot pasta, with chicken and black pepper.",
    protein: CHICKEN, slots: [req(["eggs"], 50, { min: 50, max: 100, step: 50 }), req(["parmesan"], 15, { min: 10, max: 25 }), opt(["mushrooms"], 60)],
    steps: (n, f, m) => [
      ...open(n, f),
      m(2) ? { text: `Add the sliced ${m(2)}${n(5) ? ` and crushed ${n(5)}` : ""} to the pan and fry for 4 minutes, until golden.`, minutes: 4 } : n(5) ? { text: `Add the crushed ${n(5)} to the pan for the last minute.`, minutes: 1 } : false,
      { text: `Beat the ${m(0)} with most of the grated ${m(1)}${n(4) ? ` and plenty of ${n(4)}` : ""}.` },
      { text: `Take the pan off the heat, add the drained ${n(1)} and a splash of the pasta water, then pour in the egg mix and toss fast for 1 minute, until silky and just set, not scrambled. Serve with the rest of the ${m(1)}.`, minutes: 1 },
    ],
  },
  {
    key: "broccoli", title: (n) => `chicken, broccoli${n(5) ? " and garlic" : ""} ${n(1)}`, summary: "Garlicky chicken, tender broccoli and a squeeze of lemon: light, green and fast.",
    protein: CHICKEN, slots: [req(["broccoli"], 120), opt(["lemon"], 15), CHEESE(), opt(["spices"], 0.5)],
    steps: (n, f, m) => [
      cookStarch(f(1), n(1), n(3)),
      { text: `Cut the ${m(0)} into small florets and add to the pasta pan for the last 4 minutes.`, minutes: 4 },
      meanwhile(pieces(f(0), n(0), n(2), season(n(3), n(4)))),
      !!(n(5) || m(3)) && { text: `Add ${the([n(5) && `crushed ${n(5)}`, m(3) && "spices (a pinch of chilli flakes)"])} for the last minute.`, minutes: 1 },
      { text: `Toss with the drained ${n(1)} and ${m(0)} and a splash of the pasta water${m(1) ? `, squeeze over the ${m(1)}` : ""}${m(2) ? ` and grate over the ${m(2)}` : ""}.` },
    ],
  },
  {
    key: "tuscan", title: (n) => `Tuscan chicken ${n(1)}`, summary: "Creamy garlic sauce with spinach and tomatoes, made lighter with soft cheese.",
    protein: CHICKEN, slots: [SOFT(), opt(["spinach"], 60), opt(["tomatoes"], 80), CHEESE(), opt(["spices"], 1)],
    steps: (n, f, m) => [
      ...open(n, f),
      { text: `Add ${the([m(2) && `halved ${m(2)}`, n(5) && `crushed ${n(5)}`, m(4) && "spices (dried oregano)"]) || "a splash of the pasta water"} and cook for 2 minutes.`, minutes: 2 },
      { text: `Stir in the ${m(0)} with 100 ml of the pasta water${m(1) ? ` and the ${m(1)}` : ""}, and bubble for 2 minutes until creamy.`, minutes: 2 },
      { text: toss(n, m(3) ? ` and the grated ${m(3)}` : "") },
    ],
  },
  {
    key: "alfredo", title: (n) => `lighter chicken alfredo`, summary: "Garlic, parmesan and milk with a little soft cheese: all the comfort, much less cream.",
    protein: CHICKEN, slots: [SOFT(30), req(["milk-semi"], 100, { min: 50, max: 150 }), req(["parmesan"], 15, { min: 5, max: 25 }), opt(["broccoli"], 80)],
    steps: (n, f, m) => [
      cookStarch(f(1), n(1), n(3)),
      m(3) ? { text: `Cut the ${m(3)} into small florets and add to the pasta pan for the last 4 minutes.`, minutes: 4 } : false,
      meanwhile(pieces(f(0), n(0), n(2), season(n(3), n(4)))),
      { text: `Add ${garlic(n, `the ${m(0)}`)} and the ${m(1)}, and simmer gently for 2 minutes, stirring, until smooth.`, minutes: 2 },
      { text: `Take off the heat, stir in most of the ${m(2)}, then toss through the drained ${n(1)}${m(3) ? ` and ${m(3)}` : ""}. Finish with the rest of the ${m(2)}.` },
    ],
  },
  {
    key: "greek", title: (n, m) => `Greek chicken ${n(1)} with feta${m(1) ? " and lemon" : ""}`, summary: "Lemon, oregano, tomatoes and crumbled feta: a bright, summery pasta.", cuisine: "Greek-style",
    protein: CHICKEN, slots: [req(["feta"], 30, { min: 15, max: 50 }), opt(["lemon"], 20), opt(["tomatoes"], 80), opt(["spinach"], 40), req(["spices"], 1)],
    steps: (n, f, m) => [
      cookStarch(f(1), n(1), n(3)),
      meanwhile(pieces(f(0), n(0), n(2), `toss with the spices (dried oregano)${m(1) ? ` and the ${m(1)} juice` : ""}, and ${season(n(3), n(4))}`)),
      { text: `Add ${the([m(2) && `halved ${m(2)}`, n(5) && `crushed ${n(5)}`, m(3)]) || "a splash of the pasta water"} and cook for 2 minutes.`, minutes: 2 },
      { text: `Toss with the drained ${n(1)} and a splash of the pasta water, then crumble over the ${m(0)}.` },
    ],
  },
  {
    key: "spinach-tomato", title: (n, m) => `chicken, spinach and tomato ${n(1)}`, summary: "Seared chicken folded through a fast tomato sauce with spinach wilted in.",
    protein: CHICKEN, slots: [req(["chopped-tomatoes"], 150), req(["spinach"], 60), opt(["cheddar", "feta"], 20, { min: 0, max: 40 })],
    steps: (n, f, m) => [
      ...open(n, f),
      { text: `Add ${the([n(5) && `crushed ${n(5)}`, m(0)])} and simmer for 5 minutes.`, minutes: 5 },
      { text: `Stir in the ${m(1)} until it wilts, then toss with the drained ${n(1)}${m(2) ? ` and finish with the ${m(2) === "feta" ? "crumbled" : "grated"} ${m(2)}` : ""}.`, minutes: 1 },
    ],
  },
  {
    key: "mac-cheese", title: (n, m) => `chicken${m(2) ? ` and ${m(2)}` : ""} mac and cheese`, summary: "One pot: the pasta simmers in milk until creamy, then the cheddar goes in. Chicken for protein.", cuisine: "American-style",
    protein: CHICKEN, minutes: 30, slots: [req(["milk-semi"], 250, { min: 150, max: 350 }), req(["cheddar"], 35, { min: 20, max: 60 }), opt(["broccoli"], 80), opt(["spices"], 0.5)],
    steps: (n, f, m) => [
      pieces(f(0), n(0), n(2), season(n(3), n(4))),
      { text: `Put the ${n(1)} in a saucepan with the ${m(0)} and 150 ml water, bring to a simmer and simmer for ${f(1) === "wholewheat-pasta" ? 13 : 11} minutes, stirring often so it doesn't catch, until tender and creamy.${m(2) ? ` Add the ${m(2)}, in small florets, for the last 4 minutes.` : ""}`, minutes: f(1) === "wholewheat-pasta" ? 13 : 11 },
      { text: `Take off the heat and stir in the grated ${m(1)}${m(3) ? ` and the spices (a pinch of smoked paprika)` : ""}${n(5) ? ` and the crushed ${n(5)}` : ""} until melted, then fold in the ${n(0)}.` },
    ],
  },
  {
    key: "pesto-salad", title: (n) => `chicken pesto ${n(1)} salad`, summary: "Cold pasta, pesto, chicken and tomatoes. Made the night before, it is a great packed lunch.", meal: ["lunch"],
    protein: CHICKEN, slots: [req(["pesto"], 20, { min: 10, max: 30, step: 5 }), opt(["tomatoes"], 80), opt(["spinach"], 40), opt(["mozzarella"], 30, { min: 0, max: 50 })],
    steps: (n, f, m) => [
      cookStarch(f(1), n(1), n(3)),
      meanwhile(pieces(f(0), n(0), n(2), season(n(3), n(4)))),
      { text: `Rinse the drained ${n(1)} under cold water and drain well${n(5) ? `, then toss the crushed ${n(5)} into the warm ${n(0)}` : ""}.` },
      { text: `Toss everything with the ${m(0)}${m(1) || m(2) || m(3) ? `, ${the([m(1) && `halved ${m(1)}`, m(2), m(3) && `torn ${m(3)}`])}` : ""}.` },
    ],
  },
  {
    key: "sweetcorn-salad", title: (n) => `chicken and sweetcorn ${n(1)} salad`, summary: "A creamy yoghurt-dressed pasta salad with chicken, sweetcorn and crunch. A lunchbox classic.", meal: ["lunch"], cuisine: "British",
    protein: CHICKEN, slots: [req(["sweetcorn"], 60), opt(["greek-yogurt-0"], 50), opt(["red-pepper"], 60), opt(["spring-onions"], 15), opt(["lemon"], 10)],
    steps: (n, f, m) => [
      cookStarch(f(1), n(1), n(3)),
      meanwhile(pieces(f(0), n(0), n(2), season(n(3), n(4)))),
      { text: `Rinse the drained ${n(1)} under cold water and drain well.${m(1) || n(5) || m(4) ? ` Mix ${the([m(1), n(5) && `crushed ${n(5)}`, m(4) && `${m(4)} juice`])} with a pinch of salt for the dressing.` : ""}` },
      { text: `Toss the ${n(1)} with the ${n(0)}, ${the([`drained ${m(0)}`, m(2) && `diced ${m(2)}`, m(3) && `sliced ${m(3)}`])}${m(1) || n(5) || m(4) ? " and the dressing" : ""}.` },
    ],
  },
];

// Mince, fish and pulses

const ragu = (key: string, mince: string[], title: string, summary: string): Dish => ({
  key, title: (n) => `${title} ${n(1) === "pasta" ? "with spaghetti" : `with ${n(1)}`}`, summary, minutes: 35,
  protein: { any: mince, grams: 150, min: 100, max: 230 },
  slots: [req(["chopped-tomatoes"], 200), opt(["red-onion"], 60), opt(["carrots"], 60), opt(["mushrooms"], 60), opt(["stock-cube"], 5), opt(["spices"], 1), CHEESE(["parmesan", "cheddar"], 10, 25)],
  steps: (n, f, m) => [
    m(1) || m(2) || m(3)
      ? { text: `${prep([m(3) ? "mushrooms" : "", m(3)])} Soften ${the([m(1) && `diced ${m(1)}`, m(2) && `finely diced ${m(2)}`, m(3)])} ${inFat(n(2))} over a medium heat for 8 minutes.`.trim(), minutes: 8 }
      : { text: `Heat ${n(2) ? "the oil in " : ""}a large pan over a medium-high heat.`, minutes: 1 },
    brownMince(f(0), n(0), n(2)),
    { text: `Stir in ${the([n(5) && `crushed ${n(5)}`, m(5) && "spices (dried oregano)"]) ? `${the([n(5) && `crushed ${n(5)}`, m(5) && "spices (dried oregano)"])} for 1 minute, then ` : ""}the ${m(0)}${m(4) ? ` and the ${m(4)} crumbled into 100 ml water` : " and 100 ml water"}, and simmer for 15 minutes, until thick.`, minutes: 16 },
    meanwhile(cookStarch(f(1), n(1), n(3))),
    { text: `Season with ${join([n(3), n(4)])}, toss with the ${n(1)}${m(6) ? ` and grate over the ${m(6)}` : ""}.` },
  ],
});

const OTHER_PASTA: Dish[] = [
  ragu("bolognese-beef", ["beef-mince-5", "beef-mince-10"], "Spaghetti bolognese", "The British weeknight classic: a slow-tasting ragù in 35 minutes, with carrots and mushrooms."),
  ragu("bolognese-turkey", ["turkey-mince"], "Turkey bolognese", "Lean turkey mince in a rich tomato ragù with carrots and mushrooms."),
  {
    key: "turkey-meatballs", title: (n) => `turkey meatballs in tomato sauce with ${n(1) === "pasta" ? "spaghetti" : n(1)}`, summary: "Juicy turkey meatballs simmered in tomato sauce: a family favourite, high in protein.", minutes: 35, meal: ["dinner"],
    protein: { any: ["turkey-mince"], grams: 150, min: 100, max: 230 }, slots: [req(["chopped-tomatoes"], 200), opt(["red-onion"], 50), req(["spices"], 1), opt(["spinach"], 40), CHEESE()],
    steps: (n, f, m) => [
      { text: `Mix the ${n(0)} with ${the(["spices (dried oregano)", n(5) && `crushed ${n(5)}`])} and ${season(n(3), n(4))}, then roll into walnut-sized balls.`, minutes: 8 },
      { text: `Fry the meatballs ${inFat(n(2))} over a medium-high heat for 5 minutes, turning, until browned all over.`, minutes: 5 },
      { text: `Add ${the([m(1) && `diced ${m(1)}`, m(0)])} and simmer gently for 12 minutes, until the turkey meatballs are cooked through with no pink${m(3) ? `, stirring in the ${m(3)} at the end` : ""}.`, minutes: 12 },
      meanwhile(cookStarch(f(1), n(1), n(3))),
      { text: `Serve the meatballs and sauce over the ${n(1)}${m(4) ? ` with the ${m(4)} grated over` : ""}.` },
    ],
  },
  {
    key: "tuna-bake", title: (n, m) => `tuna${m(2) ? ` and ${m(2)}` : ""} ${n(1)} bake`, summary: "Tomato, tuna and greens under a cheese crust. The store-cupboard dinner.", cuisine: "British", minutes: 40, meal: ["dinner"],
    protein: { any: ["tuna-water"], grams: 110, min: 60, max: 220 }, slots: [req(["chopped-tomatoes"], 150), req(["cheddar", "mozzarella"], 30, { min: 15, max: 60 }), opt(["sweetcorn", "peas", "spinach"], 60), opt(["red-onion"], 50)],
    steps: (n, f, m) => [
      { text: "Heat the oven to 200°C (180°C fan)." },
      { ...parboilPasta(f(1), n(1)), text: `${parboilPasta(f(1), n(1)).text}${m(2) === "peas" ? ` Add the ${m(2)} for the last 2 minutes.` : ""}` },
      { text: `${m(3) ? `Soften the diced ${m(3)} ${inFat(n(2))} for 5 minutes, then add` : "Warm"} the ${m(0)}${n(5) ? ` with the crushed ${n(5)}` : ""}${!m(3) && n(2) ? " with the oil" : ""} for 5 minutes, and ${season(n(3), n(4))}.`, minutes: m(3) ? 10 : 5 },
      { text: `Mix in the drained ${n(1)}, the flaked ${n(0)}${m(2) && m(2) !== "peas" ? ` and the ${m(2) === "sweetcorn" ? "drained " : ""}${m(2)}` : ""}${m(2) === "peas" ? ` and ${m(2)}` : ""}, tip into a dish, scatter over the ${m(1)} and bake for 15 minutes, until bubbling.`, minutes: 15 },
    ],
  },
  {
    key: "tuna-salad", title: (n) => `tuna ${n(1)} salad`, summary: "Cold pasta, tuna, crunchy veg and a lemony dressing: lunch for two days.", cuisine: "Mediterranean", meal: ["lunch"],
    protein: { any: ["tuna-water"], grams: 110, min: 60, max: 220 }, slots: [opt(["tomatoes"], 80), opt(["red-pepper", "cucumber"], 60), opt(["sweetcorn"], 50), opt(["red-onion"], 25), opt(["lemon"], 15)],
    steps: (n, f, m) => [
      cookStarch(f(1), n(1), n(3)),
      { text: `Rinse the drained ${n(1)} under cold water and drain well.` },
      { text: `Toss with the flaked ${n(0)}${m(0) || m(1) || m(2) || m(3) ? `, ${the([m(0) && `halved ${m(0)}`, m(1) && `diced ${m(1)}`, m(2) && `drained ${m(2)}`, m(3) && `finely chopped ${m(3)}`])}` : ""}${n(2) ? ", the oil" : ""}${m(4) ? ` and the ${m(4)} juice` : ""}, and ${season(n(3), n(4))}${n(5) ? `, with the crushed ${n(5)} stirred in` : ""}.` },
    ],
  },
  {
    key: "garlic-prawn", title: (n) => `${n(5) ? "garlic " : ""}prawn ${n(1) === "pasta" ? "spaghetti" : n(1)}`, summary: "Prawns, garlic, chilli and lemon with a little tomato: on the table in 15 minutes.",
    protein: { any: ["prawns"], grams: 150, min: 100, max: 220 }, slots: [opt(["tomatoes", "chopped-tomatoes"], 100), opt(["spices"], 0.5), opt(["lemon"], 15), opt(["spinach"], 40)],
    steps: (n, f, m) => [
      cookStarch(f(1), n(1), n(3)),
      meanwhile({ text: `Fry ${the([n(5) && `crushed ${n(5)}`, m(1) && "spices (chilli flakes)"]) || "the pan"} ${inFat(n(2))} for 1 minute${m(0) ? `, add the ${m(0) === "tomatoes" ? "halved tomatoes" : m(0)} and cook for 3 minutes` : ""}.`, minutes: m(0) ? 4 : 1 }),
      { text: `Add the ${n(0)} and cook for 2–3 minutes, until pink all over${m(3) ? `, stirring in the ${m(3)} to wilt` : ""}.`, minutes: 3 },
      { text: `Toss with the drained ${n(1)} and a splash of the pasta water${m(2) ? `, squeeze over the ${m(2)}` : ""}, and ${season(n(3), n(4))}.` },
    ],
  },
  {
    key: "salmon-pea", title: (n, m) => `${join(["salmon", m(0) && "pea", m(2) && "lemon"])} ${n(1)}`, summary: "Flakes of salmon, sweet peas and a lemony yoghurt sauce. Light but filling.", cuisine: "British",
    protein: { any: ["salmon"], grams: 130, min: 100, max: 200 }, slots: [opt(["peas"], 70), opt(["greek-yogurt-0", "cream-cheese-light"], 40, { by: { "cream-cheese-light": { grams: 30 } } }), opt(["lemon"], 15), opt(["spinach"], 40)],
    steps: (n, f, m) => [
      { ...cookStarch(f(1), n(1), n(3)), text: `${cookStarch(f(1), n(1), n(3)).text}${m(0) ? ` Add the ${m(0)} for the last 2 minutes.` : ""}` },
      meanwhile({ text: `Season the ${n(0)} and fry it ${inFat(n(2))} over a medium heat for 4 minutes a side, until it flakes easily. Flake it into large pieces.`, minutes: 8 }),
      { text: `Toss the drained ${n(1)}${m(0) ? ` and ${m(0)}` : ""} with ${the([m(3), m(1) && m(1), n(5) && `crushed ${n(5)}`, m(2) && `${m(2)} juice`]) || "a little of the pasta water"} off the heat, loosening with a little pasta water, then fold in the ${n(0)} and ${season(n(3), n(4))}.` },
    ],
  },
  {
    key: "lentil-bolognese", title: (n) => `lentil bolognese with ${n(1) === "pasta" ? "spaghetti" : n(1)}`, summary: "A meat-free ragù with red lentils, carrots and mushrooms. Cheap, hearty and freezes well.", minutes: 35,
    protein: { any: ["lentils"], grams: 60, min: 40, max: 100 }, slots: [req(["chopped-tomatoes"], 200), opt(["red-onion"], 60), opt(["carrots"], 60), opt(["mushrooms"], 60), opt(["stock-cube"], 5), opt(["spices"], 1), CHEESE(["parmesan", "cheddar"], 10, 25)],
    steps: (n, f, m) => [
      { text: m(1) || m(2) || m(3) ? `Soften ${the([m(1) && `diced ${m(1)}`, m(2) && `finely diced ${m(2)}`, m(3) && `sliced ${m(3)}`])} ${inFat(n(2))} over a medium heat for 8 minutes.` : `Heat ${n(2) ? "the oil in " : ""}a large pan over a medium heat.`, minutes: m(1) || m(2) || m(3) ? 8 : 1 },
      { text: `Add ${the([n(5) && `crushed ${n(5)}`, m(5) && "spices (dried oregano)", `rinsed ${n(0)}`, m(0)])}, ${m(4) ? `the ${m(4)} crumbled into ` : ""}300 ml water, and simmer for 20 minutes, stirring now and then, until the lentils are soft.`, minutes: 20 },
      meanwhile(cookStarch(f(1), n(1), n(3))),
      { text: `Season with ${join([n(3), n(4)])}, toss with the ${n(1)}${m(6) ? ` and grate over the ${m(6)}` : ""}.` },
    ],
  },
  {
    key: "pasta-e-ceci", title: (n) => `pasta e ceci`, summary: "Italian chickpea and pasta stew with garlic, rosemary and parmesan: comfort in a bowl.", minutes: 30,
    protein: { any: ["chickpeas"], grams: 150, min: 80, max: 240 }, slots: [opt(["chopped-tomatoes"], 100), opt(["stock-cube"], 5), req(["spices"], 1), CHEESE(["parmesan"], 10, 25), opt(["spinach"], 40)],
    steps: (n, f, m) => [
      { text: `Fry ${the([n(5) && `crushed ${n(5)}`, "spices (dried rosemary and a pinch of chilli flakes)"])} ${inFat(n(2))} for 1 minute, then add the drained ${n(0)}${m(0) ? ` and the ${m(0)}` : ""} and mash a few against the pan.`, minutes: 2 },
      { text: `Add 500 ml water${m(1) ? ` with the ${m(1)} crumbled in` : ""}, bring to the boil, add the ${n(1)} and simmer for ${f(1) === "wholewheat-pasta" ? 12 : 11} minutes, stirring often, until the pasta is tender and the broth is thick.`, minutes: f(1) === "wholewheat-pasta" ? 12 : 11 },
      { text: `${m(4) ? `Stir in the ${m(4)} until it wilts, then season` : "Season"} with ${join([n(3), n(4)])}${m(3) ? ` and serve with the grated ${m(3)}` : ""}.`, minutes: m(4) ? 1 : undefined },
    ],
  },
];

export const PASTA_TEMPLATES: Template[] = [...family("pasta", CHICKEN_PASTA, dish), ...family("pasta", OTHER_PASTA, dish)];
