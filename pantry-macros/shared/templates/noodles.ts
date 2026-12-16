/**
 * Noodles and wok stir-fries: everything prepped first, a hot pan, the
 * protein cooked through, quick veg, then the sauce tossed in at the end.
 */
import {
  coat, cookStarch, DRY, family, inFat, join, season, meanwhile, oil, PEPPER, pieces, SALT, shift, stirFryVeg, the,
  type Cuisine, type Name, type Slot, type Steps, type Template,
} from "./kit";

const CHICKEN: Slot = { any: ["chicken-breast", "chicken-thigh"], grams: 150, min: 100, max: 230 };
const TOFU: Slot = { any: ["tofu"], grams: 150, min: 100, max: 250 };
const PRAWNS: Slot = { any: ["prawns"], grams: 150, min: 100, max: 220 };
const opt = (any: string[], grams: number, extra: Partial<Slot> = {}): Slot => ({ any, grams, optional: true, ...extra });
const req = (any: string[], grams: number, extra: Partial<Slot> = {}): Slot => ({ any, grams, ...extra });
const SOY = (g = 15) => req(["soy-sauce"], g);
const EGG = req(["eggs"], 50, { min: 50, max: 100, step: 50 });
const PB = req(["peanut-butter"], 15, { min: 10, max: 30, step: 5 });
const NUTS = opt(["cashews"], 15, { min: 0, max: 25 });

interface Wok {
  key: string;
  title: (n: Name, m: Name) => string;
  summary: string;
  cuisine?: Cuisine;
  protein?: Slot;
  /** Black pepper, when the dish is named for it. */
  pepper?: Slot;
  /** Noodles or rice for the base. */
  base: string[];
  /** Vegetables stir-fried in the pan: m(0)…m(veg.length - 1). */
  veg: Slot[];
  /** Sauce and garnish slots after the veg. */
  extra: Slot[];
  /** Coating for the raw protein, from the extra slots (m indexes all own slots). */
  rub?: (m: Name) => string;
  /** The egg slot, scrambled in the pan, if any. */
  egg?: number;
  /** What goes in to make the sauce: "the soy sauce, honey and crushed garlic". */
  sauce: (m: Name) => string;
  /** How it is finished, one sentence or "". */
  finish?: (m: Name) => string;
  minutes?: number;
  /** Fried rice: the cooked rice goes into the pan at the end. */
  fried?: boolean;
}

const B = 5;

/** 0 protein, 1 noodles or rice, 2 oil, 3 salt, 4 black pepper, then veg, then the extra slots. */
function wok(fam: string) {
  return (w: Wok): Omit<Template, "id"> & { key: string } => ({
    key: w.key,
    title: (n) => w.title(n, shift(n, B)),
    summary: w.summary,
    minutes: w.minutes ?? 25,
    meal: ["lunch", "dinner"],
    cuisine: w.cuisine ?? "East Asian-style",
    slots: [w.protein ?? CHICKEN, { any: w.base, ...DRY }, oil(10, 25), SALT, w.pepper ?? PEPPER, ...w.veg, ...w.extra],
    steps: (n, f) => {
      const m = shift(n, B);
      const fm = shift(f, B);
      const noodles = !f(1).endsWith("rice");
      const veg = w.veg.map((_, j) => [fm(j), m(j)] as [string, string]);
      const sauce = w.sauce(m);
      const eggs = f(0) === "eggs";
      const steps: Steps = [
        w.fried
          ? { text: `Rinse the ${n(1)}, then simmer it in twice its volume of ${n(3) ? "salted " : ""}water with a lid on for 12 minutes. Spread it out on a tray to steam dry while you cook the rest.`, minutes: 12 }
          : cookStarch(f(1), n(1), n(3)),
        eggs
          ? meanwhile({ text: `Beat the ${n(0)} and ${season(n(3), n(4))}. Scramble ${inFat(n(2))} over a medium heat for 1–2 minutes, until just set, then tip onto a plate.`, minutes: 2 })
          : meanwhile(pieces(f(0), n(0), n(2), coat(w.rub?.(m) ?? "", n(3), n(4)))),
        stirFryVeg(veg, eggs ? "the pan" : `the pan with the ${n(0)}`),
        !eggs && w.egg != null && !!m(w.egg) && { text: `Push everything to one side, crack the ${m(w.egg)} into the space and scramble for 1 minute, until just set, then stir through.`, minutes: 1 },
        w.fried
          ? { text: `Tip in the ${n(1)}${sauce ? ` with ${sauce}` : ""} and stir-fry over a high heat for 3 minutes, until piping hot${eggs ? `, then fold the ${n(0)} back through` : ""}.`, minutes: 3 }
          : noodles
          ? { text: `Add the drained ${n(1)} and a splash of water${sauce ? `, then ${sauce},` : ""} and toss over a high heat for 2 minutes, until hot and glossy.`, minutes: 2 }
          : { text: `Add ${sauce || "a splash of water"}${sauce ? " with 3 tablespoons of water" : ""} and bubble for 1 minute, tossing, until glossy. Serve over the ${n(1)}.`, minutes: 1 },
        w.finish?.(m) ? { text: w.finish(m) } : false,
      ];
      return steps;
    },
  });
}

/** "Scatter over the chopped cashews and coriander and serve with lime wedges." */
const garnish = (nuts: string, herb: string, lime: string) => {
  const scatter = join([nuts && `the chopped ${nuts}`, herb && `the chopped ${herb}`]);
  if (!scatter && !lime) return "";
  if (!scatter) return `Serve with the rest of the ${lime} cut into wedges.`;
  return `Scatter over ${scatter}${lime ? ` and serve with the rest of the ${lime} cut into wedges` : ""}.`;
};

// m-index helpers per dish are written out in full so each method reads on its own.

const NOODLES: Wok[] = [
  {
    key: "chow-mein", title: () => "chicken chow mein", summary: "The takeaway favourite at home: egg noodles, crisp veg and chicken in a savoury soy sauce.",
    base: ["egg-noodles"], veg: [opt(["red-pepper", "carrots"], 80), opt(["mushrooms", "green-beans"], 60), opt(["spring-onions"], 20)],
    extra: [SOY(15), opt(["honey"], 5), opt(["garlic"], 5), opt(["ginger"], 5)],
    sauce: (m) => the([m(3), m(4), m(5) && `crushed ${m(5)}`, m(6) && `grated ${m(6)}`]),
  },
  {
    key: "pad-thai", title: () => "chicken pad thai-style noodles", summary: "Rice noodles, egg and chicken in a sweet, sour and salty sauce, finished with lime and crunch.", cuisine: "Thai-style",
    base: ["rice-noodles"], veg: [opt(["spring-onions"], 20), opt(["carrots", "red-pepper"], 60)],
    extra: [EGG, SOY(10), req(["honey"], 6), opt(["lime"], 20), opt(["spices"], 0.5), NUTS, opt(["coriander"], 5)], egg: 2,
    sauce: (m) => the([m(3), m(4), m(5) && `juice of half the ${m(5)}`, m(6) && "spices (chilli flakes)"]),
    finish: (m) => garnish(m(7), m(8), m(5)),
  },
  {
    key: "satay-noodles", title: () => "chicken satay noodles", summary: "Egg noodles in a creamy peanut, soy and lime sauce with chicken and crunchy veg.",
    base: ["egg-noodles"], veg: [opt(["red-pepper", "broccoli", "carrots"], 80), opt(["spring-onions"], 20)],
    extra: [PB, SOY(10), opt(["lime"], 15), opt(["honey"], 5), opt(["garlic"], 5), opt(["spices"], 0.5)],
    sauce: (m) => `${the([m(2), m(3), m(4) && `${m(4)} juice`, m(5), m(6) && `crushed ${m(6)}`, m(7) && "spices (chilli flakes)"])} whisked with 3 tablespoons of hot water`,
  },
  {
    key: "sweet-chilli-noodles", title: () => "sweet chilli chicken noodles", summary: "Sticky, sweet and gently hot: chicken and veg tossed with noodles in a honey chilli sauce.", cuisine: "Thai-style",
    base: ["egg-noodles", "rice-noodles"], veg: [opt(["red-pepper", "carrots", "green-beans"], 80), opt(["spring-onions"], 20)],
    extra: [req(["honey"], 10), req(["spices"], 0.5), opt(["soy-sauce"], 10), opt(["lime"], 15), opt(["garlic"], 5)],
    sauce: (m) => the([m(2), "spices (chilli flakes)", m(4), m(5) && `${m(5)} juice`, m(6) && `crushed ${m(6)}`]),
  },
  {
    key: "teriyaki-noodles", title: () => "chicken teriyaki noodles", summary: "Glossy soy, honey and ginger noodles with chicken and greens. Faster than a takeaway.", cuisine: "East Asian-style",
    base: ["egg-noodles"], veg: [opt(["broccoli", "green-beans", "red-pepper"], 80), opt(["spring-onions"], 20)],
    extra: [SOY(15), opt(["honey"], 8), opt(["ginger"], 5), opt(["garlic"], 5)],
    sauce: (m) => the([m(2), m(3), m(4) && `grated ${m(4)}`, m(5) && `crushed ${m(5)}`]),
  },
  {
    key: "singapore", title: () => "Singapore-style chicken noodles", summary: "Thin rice noodles with curry spice, chicken, peppers and peas: light and fragrant.", cuisine: "East Asian-style",
    base: ["rice-noodles"], veg: [opt(["red-pepper"], 80), opt(["peas"], 50), opt(["spring-onions"], 20)],
    extra: [req(["spices"], 3), SOY(10), opt(["garlic"], 5), opt(["ginger"], 5)],
    rub: () => "the spices (mild curry powder and a pinch of turmeric)",
    sauce: (m) => the([m(4), m(5) && `crushed ${m(5)}`, m(6) && `grated ${m(6)}`]),
  },
  {
    key: "honey-soy", title: () => "honey soy chicken noodles", summary: "A five-ingredient weeknight hero: honey, soy and garlic coat chicken, noodles and greens.",
    base: ["egg-noodles"], veg: [opt(["broccoli", "green-beans", "courgette"], 90), opt(["carrots"], 50)],
    extra: [SOY(15), req(["honey"], 10), opt(["garlic"], 5), opt(["spring-onions"], 15)],
    sauce: (m) => the([m(2), m(3), m(4) && `crushed ${m(4)}`]),
    finish: (m) => (m(5) ? `Scatter over the sliced ${m(5)}.` : ""),
  },
  {
    key: "chilli-garlic", title: () => "chilli garlic chicken noodles with green beans", summary: "Lots of garlic, a kick of chilli and squeaky green beans, all tossed through noodles.",
    base: ["egg-noodles", "rice-noodles"], veg: [req(["green-beans"], 90)],
    extra: [req(["garlic"], 8), req(["spices"], 0.5), SOY(15), opt(["honey"], 5), opt(["lime"], 15)],
    sauce: (m) => the([`crushed ${m(1)}`, "spices (chilli flakes)", m(3), m(4), m(5) && `${m(5)} juice`]),
  },
  {
    key: "pad-thai-tofu", title: () => "tofu pad thai-style noodles", summary: "Crisp tofu and egg with rice noodles in a sweet, sour and salty sauce, with lime and cashews.", cuisine: "Thai-style", protein: TOFU,
    base: ["rice-noodles"], veg: [opt(["spring-onions"], 20), opt(["carrots", "red-pepper"], 60)],
    extra: [EGG, SOY(10), req(["honey"], 6), opt(["lime"], 20), opt(["spices"], 0.5), NUTS, opt(["coriander"], 5)], egg: 2,
    sauce: (m) => the([m(3), m(4), m(5) && `juice of half the ${m(5)}`, m(6) && "spices (chilli flakes)"]),
    finish: (m) => garnish(m(7), m(8), m(5)),
  },
  {
    key: "tofu-satay", title: () => "tofu satay noodles", summary: "Crisp tofu cubes and noodles in a peanut and lime sauce, with plenty of veg.", protein: TOFU,
    base: ["egg-noodles", "rice-noodles"], veg: [opt(["red-pepper", "broccoli", "carrots"], 80), opt(["spring-onions"], 20)],
    extra: [PB, SOY(10), opt(["lime"], 15), opt(["honey"], 5), opt(["garlic"], 5)],
    sauce: (m) => `${the([m(2), m(3), m(4) && `${m(4)} juice`, m(5), m(6) && `crushed ${m(6)}`])} whisked with 3 tablespoons of hot water`,
  },
  {
    key: "prawn-chow-mein", title: () => "prawn chow mein", summary: "Juicy prawns, noodles and crunchy veg in a savoury garlic and soy sauce.", protein: PRAWNS,
    base: ["egg-noodles"], veg: [opt(["red-pepper", "carrots"], 80), opt(["mushrooms", "green-beans"], 60), opt(["spring-onions"], 20)],
    extra: [SOY(15), opt(["garlic"], 5), opt(["ginger"], 5)],
    sauce: (m) => the([m(3), m(4) && `crushed ${m(4)}`, m(5) && `grated ${m(5)}`]),
  },
];

const STIR_FRIES: Wok[] = [
  {
    key: "cashew", title: () => "chicken and cashew stir-fry", summary: "A Chinese takeaway classic: chicken, toasted cashews and peppers in a light soy and garlic sauce.",
    base: ["basmati-rice"], veg: [opt(["red-pepper", "broccoli"], 90), opt(["spring-onions"], 20)],
    extra: [req(["cashews"], 15, { min: 10, max: 25 }), SOY(15), opt(["honey"], 5), opt(["garlic"], 5), opt(["ginger"], 5)],
    sauce: (m) => the([m(2), m(3), m(4), m(5) && `crushed ${m(5)}`, m(6) && `grated ${m(6)}`]),
  },
  {
    key: "broccoli-ginger", title: () => "chicken, broccoli and ginger stir-fry", summary: "Fresh ginger, garlic and soy with tender broccoli: clean, quick and full of flavour.",
    base: ["basmati-rice"], veg: [req(["broccoli"], 120)],
    extra: [req(["ginger"], 8), SOY(15), opt(["garlic"], 5), opt(["honey"], 5), opt(["spring-onions"], 15)],
    sauce: (m) => the([`grated ${m(1)}`, m(2), m(3) && `crushed ${m(3)}`, m(4)]),
    finish: (m) => (m(5) ? `Scatter over the sliced ${m(5)}.` : ""),
  },
  {
    key: "kung-pao", title: () => "kung pao-style chicken", summary: "Sticky, hot and a little sour, with crunchy cashews standing in for peanuts.",
    base: ["basmati-rice"], veg: [opt(["red-pepper"], 80), opt(["spring-onions"], 20)],
    extra: [req(["spices"], 0.5), SOY(15), req(["honey"], 8), opt(["cashews"], 15, { min: 0, max: 25 }), opt(["garlic"], 5), opt(["ginger"], 5), opt(["lime", "lemon"], 10)],
    sauce: (m) => the(["spices (chilli flakes)", m(3), m(4), m(6) && `crushed ${m(6)}`, m(7) && `grated ${m(7)}`, m(8) && `squeeze of ${m(8)}`]),
    finish: (m) => (m(5) ? `Scatter over the ${m(5)}.` : ""),
  },
  {
    key: "black-pepper", title: () => "black pepper chicken stir-fry", summary: "Bold and peppery, with onion and pepper: a takeaway favourite made lighter.",
    pepper: req(["black-pepper"], 1),
    base: ["basmati-rice"], veg: [opt(["red-onion"], 60), opt(["red-pepper", "green-beans"], 80)],
    extra: [SOY(15), opt(["honey"], 5), opt(["garlic"], 5)],
    sauce: (m) => `${the([m(2), m(3), m(4) && `crushed ${m(4)}`])} and a good grind of extra black pepper`,
  },
  {
    key: "mushroom", title: () => "chicken and mushroom stir-fry", summary: "Golden mushrooms, chicken and garlic in a glossy soy sauce over fluffy rice.",
    base: ["basmati-rice"], veg: [req(["mushrooms"], 100), opt(["spring-onions"], 20), opt(["spinach"], 40)],
    extra: [SOY(15), opt(["garlic"], 5), opt(["honey"], 5)],
    sauce: (m) => the([m(3), m(4) && `crushed ${m(4)}`, m(5)]),
  },
  {
    key: "lemon-chicken", title: () => "Chinese-style lemon chicken", summary: "Tender chicken in a sticky lemon and honey sauce, with green veg alongside.",
    base: ["basmati-rice"], veg: [opt(["broccoli", "green-beans"], 90)],
    extra: [req(["lemon"], 30), req(["honey"], 10), opt(["soy-sauce"], 10), opt(["garlic"], 5), opt(["spring-onions"], 15)],
    sauce: (m) => the([`juice of the ${m(1)}`, m(2), m(3), m(4) && `crushed ${m(4)}`]),
    finish: (m) => (m(5) ? `Scatter over the sliced ${m(5)}.` : ""),
  },
  {
    key: "pineapple", title: () => "sweet and sour chicken with pineapple", summary: "Sweet, sharp pineapple and peppers in a tangy sauce. Lighter than the takeaway.",
    base: ["basmati-rice"], veg: [opt(["red-pepper"], 80), opt(["red-onion"], 50)],
    extra: [req(["pineapple"], 80), SOY(10), opt(["honey"], 5), opt(["chopped-tomatoes"], 80)],
    sauce: (m) => the([`${m(2)} with a little of its juice`, m(3), m(4), m(5)]),
  },
  {
    key: "chilli-chicken", title: () => "crispy chilli chicken", summary: "A lighter take on the takeaway: chicken, peppers and onion in a sticky sweet chilli sauce.",
    base: ["basmati-rice"], veg: [opt(["red-pepper"], 80), opt(["red-onion", "spring-onions"], 50, { by: { "spring-onions": { grams: 20 } } })],
    extra: [req(["spices"], 0.5), SOY(15), req(["honey"], 10), opt(["garlic"], 5), opt(["ginger"], 5)],
    sauce: (m) => the(["spices (chilli flakes)", m(3), m(4), m(5) && `crushed ${m(5)}`, m(6) && `grated ${m(6)}`]),
  },
  {
    key: "tofu-broccoli", title: (n, m) => `crispy tofu and broccoli${m(2) ? " with ginger" : ""}`, summary: "Golden tofu, tender broccoli and a gingery soy glaze: a meat-free weeknight favourite.", protein: TOFU,
    base: ["basmati-rice"], veg: [req(["broccoli"], 120)],
    extra: [SOY(15), opt(["ginger"], 6), opt(["garlic"], 5), opt(["honey"], 5), opt(["spring-onions"], 15)],
    sauce: (m) => the([m(1), m(2) && `grated ${m(2)}`, m(3) && `crushed ${m(3)}`, m(4)]),
    finish: (m) => (m(5) ? `Scatter over the sliced ${m(5)}.` : ""),
  },
];

const EGGS_MAIN: Slot = { any: ["eggs"], grams: 150, min: 100, max: 200, step: 50 };

const FRIED_RICE: Wok[] = [
  {
    key: "chicken", title: () => "chicken fried rice", summary: "Better than the takeaway: chicken, egg, peas and spring onions tossed with steamed-dry rice and soy.", fried: true,
    base: ["basmati-rice"], veg: [opt(["peas", "sweetcorn"], 60), opt(["carrots", "red-pepper"], 50), opt(["spring-onions"], 20)],
    extra: [opt(["eggs"], 50, { min: 50, max: 100, step: 50 }), SOY(15), opt(["garlic"], 5), opt(["ginger"], 5)], egg: 3,
    sauce: (m) => the([m(4), m(5) && `crushed ${m(5)}`, m(6) && `grated ${m(6)}`]),
  },
  {
    key: "egg", title: () => "egg fried rice with peas", summary: "A storecupboard hero: fluffy egg, sweet peas and soy-seasoned rice in 20 minutes.", protein: EGGS_MAIN, fried: true,
    base: ["basmati-rice"], veg: [req(["peas"], 70), opt(["spring-onions"], 20), opt(["mushrooms", "red-pepper"], 60)],
    extra: [SOY(15), opt(["garlic"], 5), opt(["cashews"], 15, { min: 0, max: 25 })],
    sauce: (m) => the([m(3), m(4) && `crushed ${m(4)}`]),
    finish: (m) => (m(5) ? `Scatter over the chopped ${m(5)}.` : ""),
  },
  {
    key: "prawn", title: () => "prawn fried rice", summary: "Juicy prawns, egg and peas with soy and garlic: a quick fried rice for any night.", protein: PRAWNS, fried: true,
    base: ["basmati-rice"], veg: [opt(["peas", "sweetcorn"], 60), opt(["spring-onions"], 20)],
    extra: [opt(["eggs"], 50, { min: 50, max: 100, step: 50 }), SOY(15), opt(["garlic"], 5)], egg: 2,
    sauce: (m) => the([m(3), m(4) && `crushed ${m(4)}`]),
  },
  {
    key: "pineapple", title: () => "Thai-style pineapple chicken fried rice", summary: "Sweet pineapple, chicken and a hint of curry spice, finished with lime and cashews.", cuisine: "Thai-style", fried: true,
    base: ["basmati-rice"], veg: [opt(["red-pepper", "peas"], 60), opt(["spring-onions"], 20)],
    extra: [req(["pineapple"], 60), SOY(15), opt(["spices"], 1), opt(["lime"], 15), NUTS, opt(["coriander"], 5)],
    rub: (m) => (m(4) ? "the spices (mild curry powder)" : ""),
    sauce: (m) => the([m(2), m(3)]),
    finish: (m) => garnish(m(6), m(7), m(5)),
  },
  {
    key: "tofu", title: () => "crispy tofu fried rice", summary: "Golden tofu, veg and egg-free fried rice with soy, garlic and ginger: vegan and quick.", protein: TOFU, fried: true,
    base: ["basmati-rice"], veg: [opt(["peas", "sweetcorn"], 60), opt(["carrots", "red-pepper", "broccoli"], 60), opt(["spring-onions"], 20)],
    extra: [SOY(15), opt(["garlic"], 5), opt(["ginger"], 5)],
    sauce: (m) => the([m(3), m(4) && `crushed ${m(4)}`, m(5) && `grated ${m(5)}`]),
  },
];

export const NOODLE_TEMPLATES: Template[] = [...family("noodles", NOODLES, wok("noodles")), ...family("stir-fry", STIR_FRIES, wok("stir-fry")), ...family("fried-rice", FRIED_RICE, wok("fried-rice"))];
