/**
 * Curries: the takeaway favourites made at home, lighter (yoghurt or light
 * coconut milk where a restaurant would use cream), each with its own spice
 * mix and sauce. Rice, naan or cauliflower rice on the side, whichever fits.
 */
import type { RecipeStep } from "../types";
import {
  CAULI_RICE, cookStarch, DRY, family, join, meanwhile, isAre, NAAN, oil, pieces, SALT, sentence, shift, warmBread, type Cuisine, type Name, type Slot, type Template,
} from "./kit";

interface Curry {
  key: string;
  title: (p: string, m: Name) => string;
  summary: string;
  cuisine?: Cuisine;
  proteins?: string[];
  spices: string; // what "the spices" are in this dish
  spicesOptional?: boolean;
  slots: Slot[]; // the dish's own slots, read with m(0), m(1)…
  /** Stirred in with the garlic and spices: butter, curry paste. */
  fry?: (m: Name) => string;
  /** What the protein simmers in: "the chopped tomatoes and 100 ml water". */
  sauce: (m: Name) => string;
  /** Off the heat: yoghurt, spinach, lemon. A sentence or "". */
  finish?: (m: Name) => string;
  carbs?: string[];
  simmer?: number; // minutes the sauce needs on its own (lentils, potatoes)
}

const CHICKEN = ["chicken-thigh", "chicken-breast"];
const opt = (any: string[], grams: number, extra: Partial<Slot> = {}): Slot => ({ any, grams, optional: true, ...extra });
const req = (id: string, grams: number, extra: Partial<Slot> = {}): Slot => ({ any: [id], grams, ...extra });
const TOMS = (g = 200): Slot => ({ any: ["chopped-tomatoes", "tomatoes"], grams: g });
const YOG = (g = 60): Slot => opt(["greek-yogurt-0"], g);
const COCONUT = (g = 150): Slot => ({ any: ["coconut-milk-light"], grams: g, min: 80, max: 200 });
const toms = (n: string) => (n === "tomatoes" ? "chopped fresh tomatoes" : n);
const B = 8;

/** The protein goes into the sauce: chicken seals then simmers, prawns go in at the end, pulses simmer with it. */
function protein(id: string, name: string, sauce: string, extra: number): RecipeStep {
  switch (id) {
    case "chicken-thigh":
    case "chicken-breast": {
      const t = (id === "chicken-thigh" ? 15 : 12) + extra;
      return { text: `Add the ${name}, cut into bite-sized pieces, and stir for 3 minutes to seal. Add ${sauce} and simmer for ${t} minutes, stirring now and then, until the ${name} ${isAre(name)} cooked through with no pink.`, minutes: 3 + t };
    }
    case "prawns":
      return { text: `Add ${sauce} and simmer for ${8 + extra} minutes to thicken. Add the ${name} for the last 3 minutes, until pink all over.`, minutes: 11 + extra };
    case "tofu":
      return { text: `Add ${sauce} and simmer for ${8 + extra} minutes to thicken. Stir the golden ${name} back in for the last 2 minutes so it stays crisp at the edges.`, minutes: 10 + extra };
    case "chickpeas":
    case "kidney-beans":
      return { text: `Add the drained ${name} and ${sauce} and simmer for ${12 + extra} minutes, stirring now and then, until thick.`, minutes: 12 + extra };
    case "lentils":
      return { text: `Rinse the ${name}, add them with ${sauce} and 3 times their volume of water, and simmer for 20 minutes, stirring often, until soft and thick.`, minutes: 20 };
    case "eggs":
      return { text: `Add ${sauce} and simmer for ${10 + extra} minutes. Meanwhile boil the ${name} for 8 minutes until hard-boiled, peel, halve and sit them in the sauce for the last 2 minutes.`, minutes: 10 + extra };
    default:
      throw new Error(`curry protein: ${id}`);
  }
}

function curry(c: Curry): Omit<Template, "id"> & { key: string } {
  const proteins = c.proteins ?? CHICKEN;
  const carbs = c.carbs ?? ["basmati-rice", "naan", "cauliflower"];
  const amount: Slot = proteins[0] === "lentils" ? { any: proteins, grams: 70, min: 40, max: 100 }
    : proteins[0] === "eggs" ? { any: proteins, grams: 100, min: 100, max: 200, step: 50 }
    : proteins[0] === "chickpeas" ? { any: proteins, grams: 160, min: 100, max: 240 }
    : { any: proteins, grams: 170, min: 100, max: 250, by: { tofu: { grams: 150, min: 100, max: 250 } } };
  return {
    key: c.key,
    title: (n, f) => c.title(n(0) ? (f(0).startsWith("chicken") ? "chicken" : n(0)) : "", shift(n, B)),
    summary: c.summary,
    minutes: 40,
    meal: ["dinner"],
    cuisine: c.cuisine ?? "Indian-style",
    slots: [
      amount,
      { any: carbs, ...DRY, by: { naan: NAAN, cauliflower: CAULI_RICE }, best: true },
      opt(["red-onion"], 80),
      opt(["garlic"], 6),
      opt(["ginger"], 6),
      oil(10, 25),
      SALT,
      { any: ["spices"], grams: c.spicesOptional ? 1 : 4, optional: !!c.spicesOptional },
      ...c.slots,
    ],
    steps: (n, f) => {
      const m = shift(n, B);
      const pan = n(5) ? "Heat the oil in a large pan" : "Heat a large non-stick pan";
      const rice = f(1) === "basmati-rice";
      const fryIn = join([n(3) && `crushed ${n(3)}`, n(4) && `grated ${n(4)}`, c.fry?.(m), n(7) && `spices (${c.spices})`]);
      const base: RecipeStep = n(2)
        ? { text: `${pan} and soften the sliced ${n(2)} over a medium heat for 8 minutes, until golden.`, minutes: 8 }
        : { text: `${pan} over a medium heat.`, minutes: 1 };
      return [
        rice && cookStarch(f(1), n(1), n(6)),
        f(0) === "tofu" && pieces(f(0), n(0), n(5), "and set aside"),
        rice ? meanwhile(base) : base,
        !!fryIn && { text: `Stir in the ${fryIn} and cook for 1 minute, until fragrant.`, minutes: 1 },
        protein(f(0), n(0), c.sauce(m), c.simmer ?? 0),
        { text: `${c.finish?.(m) ? `${c.finish(m)} ` : ""}Taste and season with salt.${rice ? ` Serve over the ${n(1)}.` : ""}` },
        !rice && (() => {
          const s = f(1) === "cauliflower" ? cookStarch(f(1), n(1), n(6)) : warmBread(f(1), n(1));
          return { ...s, text: `${s.text} Serve the curry with the ${n(1)}.` };
        })(),
      ];
    },
  };
}

const CURRIES: Curry[] = [
  {
    key: "tikka-masala", title: (p) => `${p} tikka masala`, summary: "The takeaway favourite made lighter: a spiced tomato sauce finished with yoghurt instead of cream.",
    spices: "garam masala, ground cumin, paprika and turmeric", slots: [TOMS(), YOG(80), opt(["lemon"], 10)],
    sauce: (m) => `the ${toms(m(0))} and 100 ml water`,
    finish: (m) => sentence([m(1) && `take off the heat and stir in the ${m(1)}`, m(2) && `add a squeeze of ${m(2)}`]),
  },
  {
    key: "butter-chicken", title: (p) => `lighter butter ${p}`, summary: "Mild, buttery and tomatoey, with light soft cheese for the creaminess and a fraction of the butter.",
    spices: "garam masala, paprika and a pinch of cinnamon", slots: [TOMS(), req("butter", 8, { min: 5, max: 15, step: 1 }), opt(["cream-cheese-light"], 30, { min: 0, max: 50 }), opt(["honey"], 5)],
    fry: (m) => `${m(1)}`,
    sauce: (m) => join([`the ${toms(m(0))}`, m(3) && `the ${m(3)}`, "100 ml water"]),
    finish: (m) => (m(2) ? `Stir in the ${m(2)} until smooth.` : ""),
  },
  {
    key: "korma", title: (p) => `${p} korma`, summary: "Gentle and creamy with light coconut milk and a few cashews: the mildest curry on the menu.",
    spices: "garam masala, turmeric and a pinch of cinnamon", slots: [COCONUT(), opt(["cashews"], 10, { min: 0, max: 20 }), YOG(40), opt(["honey"], 5)],
    sauce: (m) => join([`the ${m(0)}`, m(3) && `the ${m(3)}`]),
    finish: (m) => sentence([m(2) && `take off the heat and stir in the ${m(2)}`, m(1) && `scatter over the ${m(1)}`]),
  },
  {
    key: "jalfrezi", title: (p) => `${p} jalfrezi`, summary: "A hot, punchy stir-fried curry with peppers and onions that keep a little bite.",
    spices: "ground cumin, turmeric, garam masala and plenty of chilli flakes", slots: [TOMS(150), opt(["red-pepper"], 100), opt(["coriander"], 5)],
    fry: (m) => (m(1) ? `${m(1)}, cut into chunks` : ""),
    sauce: (m) => `the ${toms(m(0))} and a splash of water`,
    finish: (m) => (m(2) ? `Scatter over the chopped ${m(2)}.` : ""),
  },
  {
    key: "balti", title: (p) => `${p} balti`, summary: "A quick, aromatic tomato curry with peppers and spinach, cooked in one pan.",
    spices: "garam masala, ground cumin, paprika and a pinch of chilli", slots: [TOMS(), opt(["red-pepper"], 80), opt(["spinach"], 60)],
    fry: (m) => (m(1) ? `sliced ${m(1)}` : ""),
    sauce: (m) => `the ${toms(m(0))} and 100 ml water`,
    finish: (m) => (m(2) ? `Stir in the ${m(2)} until it wilts.` : ""),
  },
  {
    key: "madras", title: (p) => `${p} madras`, summary: "Fairly hot, rich and tangy, with a squeeze of lemon to lift it.",
    spices: "hot chilli powder, ground cumin, turmeric and garam masala", slots: [TOMS(), opt(["lemon"], 15), opt(["coriander"], 5)],
    sauce: (m) => `the ${toms(m(0))} and 100 ml water`,
    finish: (m) => sentence([m(1) && `squeeze in the ${m(1)} juice`, m(2) && `scatter over the chopped ${m(2)}`]),
  },
  {
    key: "bhuna", title: (p) => `${p} bhuna`, summary: "A thick, dry-ish curry where the spices are fried hard and the sauce cooks right down.",
    spices: "ground cumin, paprika, turmeric and garam masala", slots: [TOMS(150), opt(["red-pepper"], 60)],
    fry: (m) => (m(1) ? `diced ${m(1)}` : ""),
    sauce: (m) => `the ${toms(m(0))}, with no extra water,`,
    finish: () => "Let it catch a little and cook down until the sauce clings.",
  },
  {
    key: "saag", title: (p) => `${p} saag`, summary: "A spinach curry, green and garlicky, with a spoonful of yoghurt to finish.",
    spices: "ground cumin, garam masala, turmeric and chilli flakes", slots: [req("spinach", 120), opt(["chopped-tomatoes", "tomatoes"], 100), YOG(40)],
    sauce: (m) => join([m(1) && `the ${toms(m(1))}`, "a splash of water"]),
    finish: (m) => `Stir in the ${m(0)} a handful at a time until it wilts${m(2) ? `, then take off the heat and stir in the ${m(2)}` : ""}.`,
  },
  {
    key: "chickpea", title: (p) => `${p} and chickpea curry`, summary: "Chicken and chickpeas in a spiced tomato sauce: extra protein and fibre, same pan.",
    spices: "ground cumin, garam masala, turmeric and chilli", slots: [{ any: ["chickpeas"], grams: 100, min: 60, max: 160 }, TOMS(), opt(["spinach"], 50)],
    sauce: (m) => `the drained ${m(0)}, the ${toms(m(1))} and 100 ml water`,
    finish: (m) => (m(2) ? `Stir in the ${m(2)} until it wilts.` : ""),
  },
  {
    key: "sweet-potato", title: (p) => `${p} and sweet potato curry`, summary: "Chunks of sweet potato simmered soft in a coconut and tomato sauce with chicken.",
    spices: "curry powder, ground cumin and turmeric", slots: [{ any: ["sweet-potato"], grams: 150, min: 100, max: 250 }, opt(["coconut-milk-light"], 120), opt(["chopped-tomatoes"], 150), opt(["spinach"], 50)],
    sauce: (m) => join([`the ${m(0)}, peeled and cut into 2 cm cubes`, m(1) && `the ${m(1)}`, m(2) && `the ${m(2)}`, "100 ml water"]),
    simmer: 0,
    finish: (m) => (m(3) ? `Stir in the ${m(3)} until it wilts.` : ""),
  },
  {
    key: "dhansak", title: (p) => `${p} dhansak`, summary: "Sweet, sour and hot: chicken cooked with red lentils and a little pineapple.",
    spices: "garam masala, ground cumin, turmeric and chilli", slots: [req("lentils", 40, { min: 30, max: 60 }), opt(["pineapple"], 60), opt(["chopped-tomatoes"], 100), opt(["lemon"], 10)],
    sauce: (m) => join([`the rinsed ${m(0)}`, m(1) && `the ${m(1)}`, m(2) && `the ${m(2)}`, "300 ml water"]),
    simmer: 5,
    finish: (m) => (m(3) ? `Squeeze in the ${m(3)} juice.` : ""),
  },
  {
    key: "rogan-josh", title: (p) => `${p} rogan josh`, summary: "A deep red, aromatic curry with paprika and warm spices, finished with a little yoghurt.",
    spices: "paprika, ground cumin, garam masala and a pinch of cinnamon", slots: [TOMS(), YOG(50), opt(["red-pepper"], 60)],
    fry: (m) => (m(2) ? `sliced ${m(2)}` : ""),
    sauce: (m) => `the ${toms(m(0))} and 100 ml water`,
    finish: (m) => (m(1) ? `Take off the heat and stir in the ${m(1)}.` : ""),
  },
  {
    key: "thai-green", title: (p) => `Thai green ${p} curry`, summary: "Fragrant and fresh: green curry paste and light coconut milk with green beans and lime.", cuisine: "Thai-style",
    spices: "a pinch of chilli flakes", spicesOptional: true, carbs: ["basmati-rice", "cauliflower"],
    slots: [req("curry-paste", 25, { min: 15, max: 40 }), COCONUT(180), opt(["green-beans"], 80), opt(["lime", "lemon"], 15), opt(["soy-sauce"], 8), opt(["coriander"], 5)],
    fry: (m) => `green ${m(0)}`,
    sauce: (m) => join([`the ${m(1)}`, m(2) && `the trimmed ${m(2)}`, m(4) && `the ${m(4)}`]),
    finish: (m) => sentence([m(3) && `squeeze in the ${m(3)} juice`, m(5) && `scatter over the chopped ${m(5)}`]),
  },
  {
    key: "thai-red", title: (p) => `Thai red ${p} curry`, summary: "Red curry paste, light coconut milk, sweet peppers and a squeeze of lime.", cuisine: "Thai-style",
    spices: "a pinch of chilli flakes", spicesOptional: true, carbs: ["basmati-rice", "cauliflower"],
    slots: [req("curry-paste", 25, { min: 15, max: 40 }), COCONUT(180), opt(["red-pepper"], 80), opt(["lime", "lemon"], 15), opt(["soy-sauce"], 8), opt(["coriander"], 5)],
    fry: (m) => `red ${m(0)}`,
    sauce: (m) => join([`the ${m(1)}`, m(2) && `the sliced ${m(2)}`, m(4) && `the ${m(4)}`]),
    finish: (m) => sentence([m(3) && `squeeze in the ${m(3)} juice`, m(5) && `scatter over the chopped ${m(5)}`]),
  },
  {
    key: "massaman", title: (p) => `massaman-style ${p} curry`, summary: "Mild, rich and nutty: potatoes and chicken in coconut milk with peanut butter stirred through.", cuisine: "Thai-style",
    spices: "a pinch of cinnamon", spicesOptional: true, carbs: ["basmati-rice", "cauliflower"],
    slots: [req("curry-paste", 20, { min: 15, max: 30 }), COCONUT(150), { any: ["potatoes"], grams: 150, min: 100, max: 250 }, opt(["peanut-butter"], 15, { min: 0, max: 25 })],
    fry: (m) => m(0),
    sauce: (m) => `the ${m(1)}, the ${m(2)} cut into 2 cm cubes and 100 ml water`,
    simmer: 3,
    finish: (m) => (m(3) ? `Stir in the ${m(3)} until melted into the sauce.` : ""),
  },
  {
    key: "jamaican", title: (p) => `Jamaican-style curry ${p}`, summary: "Curry powder, allspice and thyme with potatoes cooked soft in the sauce: Caribbean comfort food.", cuisine: "Caribbean-style",
    spices: "curry powder, allspice and dried thyme", carbs: ["basmati-rice", "cauliflower"],
    slots: [{ any: ["potatoes"], grams: 150, min: 100, max: 250 }, opt(["chopped-tomatoes"], 100), opt(["spring-onions"], 20)],
    sauce: (m) => join([`the ${m(0)}, cut into 2 cm cubes`, m(1) && `the ${m(1)}`, "200 ml water"]),
    simmer: 3,
    finish: (m) => (m(2) ? `Scatter over the sliced ${m(2)}.` : ""),
  },
  // Not chicken
  {
    key: "chana-masala", title: () => "chana masala", summary: "Chickpeas in a tangy, spiced tomato and onion sauce: a cupboard curry that tastes of much more.",
    proteins: ["chickpeas"], spices: "ground cumin, garam masala, turmeric and chilli", slots: [TOMS(), opt(["lemon"], 10), opt(["spinach"], 50)],
    sauce: (m) => `the ${toms(m(0))} and 100 ml water`,
    finish: (m) => sentence([m(2) && `stir in the ${m(2)} until it wilts`, m(1) && `squeeze in the ${m(1)} juice`]),
  },
  {
    key: "chickpea-coconut", title: () => "chickpea, spinach and coconut curry", summary: "Creamy coconut, chickpeas and spinach with warming spice. Vegan and ready in half an hour.",
    proteins: ["chickpeas"], spices: "curry powder, ground cumin and turmeric", slots: [COCONUT(150), req("spinach", 80), opt(["chopped-tomatoes"], 100)],
    sauce: (m) => join([`the ${m(0)}`, m(2) && `the ${m(2)}`]),
    finish: (m) => `Stir in the ${m(1)} until it wilts.`,
  },
  {
    key: "thai-red-prawn", title: () => "Thai red prawn curry", summary: "Juicy prawns in a red curry and coconut sauce with peppers and lime.", cuisine: "Thai-style",
    proteins: ["prawns"], spices: "a pinch of chilli flakes", spicesOptional: true, carbs: ["basmati-rice", "cauliflower"],
    slots: [req("curry-paste", 25, { min: 15, max: 40 }), COCONUT(180), opt(["red-pepper"], 80), opt(["lime", "lemon"], 15)],
    fry: (m) => `red ${m(0)}`,
    sauce: (m) => join([`the ${m(1)}`, m(2) && `the sliced ${m(2)}`]),
    finish: (m) => (m(3) ? `Squeeze in the ${m(3)} juice.` : ""),
  },
  {
    key: "tofu-thai-green", title: () => "Thai green tofu curry", summary: "Crisp tofu in a fragrant green curry with light coconut milk and green beans.", cuisine: "Thai-style",
    proteins: ["tofu"], spices: "a pinch of chilli flakes", spicesOptional: true, carbs: ["basmati-rice", "cauliflower"],
    slots: [req("curry-paste", 25, { min: 15, max: 40 }), COCONUT(180), opt(["green-beans"], 80), opt(["lime", "lemon"], 15), opt(["soy-sauce"], 8)],
    fry: (m) => `green ${m(0)}`,
    sauce: (m) => join([`the ${m(1)}`, m(2) && `the trimmed ${m(2)}`, m(4) && `the ${m(4)}`]),
    finish: (m) => (m(3) ? `Squeeze in the ${m(3)} juice.` : ""),
  },
  {
    key: "tofu-tikka-masala", title: () => "tofu tikka masala", summary: "Golden tofu in a lighter tikka masala sauce: tomato, warm spice and a spoonful of yoghurt.",
    proteins: ["tofu"], spices: "garam masala, ground cumin, paprika and turmeric", slots: [TOMS(), YOG(60)],
    sauce: (m) => `the ${toms(m(0))} and 100 ml water`,
    finish: (m) => (m(1) ? `Take off the heat and stir in the ${m(1)}.` : ""),
  },
  {
    key: "egg", title: () => "egg curry", summary: "Hard-boiled eggs in a spiced onion and tomato masala: an Indian home-cooking classic.",
    proteins: ["eggs"], spices: "garam masala, ground cumin, turmeric and chilli", slots: [TOMS(), opt(["spinach"], 50)],
    sauce: (m) => `the ${toms(m(0))} and 100 ml water`,
    finish: (m) => (m(1) ? `Stir in the ${m(1)} until it wilts.` : ""),
  },
  {
    key: "lentil-sweet-potato", title: () => "red lentil and sweet potato curry", summary: "Lentils and sweet potato simmered soft with spices: thick, filling and cheap.",
    proteins: ["lentils"], spices: "curry powder, ground cumin and turmeric", slots: [{ any: ["sweet-potato"], grams: 150, min: 100, max: 250 }, opt(["chopped-tomatoes"], 100), opt(["spinach"], 50)],
    sauce: (m) => join([`the ${m(0)}, cut into 1 cm cubes`, m(1) && `the ${m(1)}`]),
    finish: (m) => (m(2) ? `Stir in the ${m(2)} until it wilts.` : ""),
  },
  {
    key: "cauliflower-chickpea", title: () => "cauliflower and chickpea curry", summary: "Cauliflower florets and chickpeas in a spiced tomato sauce. Vegan, filling and quick.",
    proteins: ["chickpeas"], spices: "curry powder, ground cumin and turmeric", carbs: ["basmati-rice", "naan"],
    slots: [req("cauliflower", 150), TOMS(150), opt(["spinach"], 50)],
    sauce: (m) => `the ${m(0)}, cut into small florets, the ${toms(m(1))} and 150 ml water`,
    finish: (m) => (m(2) ? `Stir in the ${m(2)} until it wilts.` : ""),
  },
  {
    key: "tarka-dal", title: () => "tarka dal", summary: "Soft, comforting red lentils topped with spices fried in butter: proper weeknight food.",
    proteins: ["lentils"], spices: "ground cumin, turmeric and chilli flakes", carbs: ["basmati-rice", "naan"],
    slots: [opt(["chopped-tomatoes", "tomatoes"], 100), opt(["butter"], 8, { min: 0, max: 15, step: 1 }), opt(["spinach"], 50), opt(["lemon"], 10)],
    fry: (m) => (m(1) ? m(1) : ""),
    sauce: (m) => (m(0) ? `the ${toms(m(0))}` : "a pinch of the salt"),
    finish: (m) => sentence([m(2) && `stir in the ${m(2)} until it wilts`, m(3) && `squeeze in the ${m(3)} juice`]),
  },
];

export const CURRY_TEMPLATES: Template[] = family("curry", CURRIES, curry);
