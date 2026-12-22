/**
 * Flavour profiles shared by several dish families: the same piri piri coating
 * makes a rice bowl, a traybake and a wrap, each its own dish with its own
 * title and method. A profile owns a few slots (spices, lemon, honey…) and
 * says how they go on: a coating before cooking, a glaze in the pan after, or
 * a sauce to serve.
 */
import type { RecipeStep } from "../types";
import { join, the, type Cuisine, type Name, type Slot } from "./kit";

export interface Profile {
  key: string;
  /** "piri piri chicken", "chicken teriyaki": the dish name around the protein word. */
  dish: (p: string, m: Name) => string;
  cuisine: Cuisine;
  slots: Slot[];
  /** What the raw protein is tossed with: "the spices (…) and the lemon juice", or "". */
  rub: (m: Name) => string;
  /** A glaze or sauce finished in the pan once the protein is cooked. */
  glaze?: (m: Name, p: string) => RecipeStep | false;
  /** One sentence to serve: a dressing, a dip, a garnish. */
  sauce?: (m: Name) => string;
  /** For summaries: "smoky paprika, garlic and chilli". */
  taste: string;
  /** Pan glazes don't suit an oven tray. */
  ovenOk: boolean;
}

const req = (id: string, grams: number): Slot => ({ any: [id], grams });
const opt = (any: string[], grams: number): Slot => ({ any, grams, optional: true });
const juice = (n: string) => (n ? `the ${n} juice` : "");

export const PROFILES: Record<string, Profile> = {
  teriyaki: {
    key: "teriyaki", dish: (p) => `${p} teriyaki`, cuisine: "East Asian-style", taste: "a sticky soy, honey and ginger glaze", ovenOk: false,
    slots: [req("soy-sauce", 15), opt(["honey"], 8), opt(["garlic"], 5), opt(["ginger"], 5)],
    rub: () => "",
    glaze: (m, p) => ({ text: `Add ${the([m(0), m(1), m(2) && `crushed ${m(2)}`, m(3) && `grated ${m(3)}`])} with 3 tablespoons of water. Bubble for 1–2 minutes, turning the ${p}, until sticky and glazed.`, minutes: 2 }),
  },
  "honey-garlic": {
    key: "honey-garlic", dish: (p) => `honey garlic ${p}`, cuisine: "East Asian-style", taste: "a sticky honey and garlic glaze", ovenOk: false,
    slots: [req("honey", 12), req("garlic", 6), opt(["soy-sauce"], 10), opt(["lemon"], 15)],
    rub: () => "",
    glaze: (m, p) => ({ text: `Add ${the([m(0), `crushed ${m(1)}`, m(2), juice(m(3))])} with 2 tablespoons of water. Bubble for 1–2 minutes, turning the ${p}, until sticky and glossy.`, minutes: 2 }),
  },
  "sweet-chilli": {
    key: "sweet-chilli", dish: (p) => `sweet chilli ${p}`, cuisine: "Thai-style", taste: "honey, chilli and lime", ovenOk: false,
    slots: [req("honey", 12), req("spices", 1), opt(["lime", "lemon"], 15), opt(["garlic"], 5), opt(["soy-sauce"], 10)],
    rub: () => "",
    glaze: (m, p) => ({ text: `Stir in ${the([m(0), "chilli flakes", juice(m(2)), m(3) && `crushed ${m(3)}`, m(4)])} with 2 tablespoons of water. Bubble for 1–2 minutes, turning the ${p}, until sticky.`, minutes: 2 }),
  },
  korean: {
    key: "korean", dish: (p) => `Korean-style ${p}`, cuisine: "East Asian-style", taste: "soy, garlic, ginger and chilli", ovenOk: false,
    slots: [req("soy-sauce", 15), req("spices", 1), opt(["honey"], 8), opt(["garlic"], 5), opt(["ginger"], 5), opt(["spring-onions"], 15)],
    rub: () => "",
    glaze: (m, p) => ({ text: `Add ${the([m(0), "chilli flakes", m(2), m(3) && `crushed ${m(3)}`, m(4) && `grated ${m(4)}`])} with 2 tablespoons of water. Bubble for 1–2 minutes, turning the ${p}, until sticky.`, minutes: 2 }),
    sauce: (m) => (m(5) ? `Scatter over the sliced ${m(5)}.` : ""),
  },
  satay: {
    key: "satay", dish: (p) => `${p} satay`, cuisine: "East Asian-style", taste: "a peanut, soy and lime sauce", ovenOk: false,
    slots: [{ any: ["peanut-butter"], grams: 20, min: 10, max: 35, step: 5 }, opt(["soy-sauce"], 10), opt(["honey"], 5), opt(["lime", "lemon"], 15), opt(["garlic"], 5)],
    rub: () => "",
    glaze: (m, p) => ({ text: `Whisk ${the([m(0), m(1), m(2), juice(m(3)), m(4) && `crushed ${m(4)}`])} with 4 tablespoons of hot water until smooth. Pour into the pan and bubble for 1 minute, until the sauce coats the ${p}.`, minutes: 1 }),
  },
  "salt-pepper": {
    key: "salt-pepper", dish: (p) => `salt and pepper ${p}`, cuisine: "East Asian-style", taste: "black pepper, five-spice and garlic, the takeaway favourite", ovenOk: false,
    slots: [req("black-pepper", 1), req("spices", 1), opt(["garlic"], 6), opt(["spring-onions"], 20)],
    rub: (m) => the([m(0), "spices (Chinese five-spice, or a pinch of chilli flakes)"]),
    glaze: (m) => !!(m(2) || m(3)) && { text: `Add ${the([m(2) && `crushed ${m(2)}`, m(3) && `sliced ${m(3)}`])} and stir-fry for 1 minute more.`, minutes: 1 },
  },
  "sweet-sour": {
    key: "sweet-sour", dish: (p) => `sweet and sour ${p}`, cuisine: "East Asian-style", taste: "pineapple, soy and a sharp lemon edge", ovenOk: false,
    slots: [req("pineapple", 80), opt(["honey"], 8), opt(["soy-sauce"], 10), opt(["lemon"], 15)],
    rub: () => "",
    glaze: (m, p) => ({ text: `Add ${the([`${m(0)} with its juice`, m(1), m(2), juice(m(3))])}. Bubble for 2–3 minutes, stirring, until glossy and coating the ${p}.`, minutes: 3 }),
  },
  jerk: {
    key: "jerk", dish: (p) => `jerk ${p}`, cuisine: "Caribbean-style", taste: "allspice, thyme, chilli and lime", ovenOk: true,
    slots: [req("spices", 4), opt(["lime", "lemon"], 15), opt(["garlic"], 5), opt(["honey"], 5), opt(["soy-sauce"], 8), opt(["spring-onions"], 15)],
    rub: (m) => join([the(["spices (allspice, dried thyme, a little cinnamon and chilli flakes)"]), juice(m(1)), m(2) && `the crushed ${m(2)}`, m(3) && `the ${m(3)}`, m(4) && `the ${m(4)}`]),
    sauce: (m) => (m(5) ? `Scatter over the sliced ${m(5)}.` : ""),
  },
  cajun: {
    key: "cajun", dish: (p) => `Cajun ${p}`, cuisine: "American-style", taste: "smoky Cajun spice", ovenOk: true,
    slots: [req("spices", 4), opt(["lime", "lemon"], 10)],
    rub: (m) => join([the(["spices (smoked paprika, dried oregano, ground cumin and a pinch of cayenne)"]), juice(m(1))]),
  },
  "piri-piri": {
    key: "piri-piri", dish: (p) => `piri piri ${p}`, cuisine: "Portuguese-style", taste: "smoky paprika, garlic, lemon and chilli", ovenOk: true,
    slots: [req("spices", 3), opt(["lemon"], 20), opt(["garlic"], 5)],
    rub: (m) => join([the(["spices (smoked paprika, chilli flakes and dried oregano)"]), juice(m(1)), m(2) && `the crushed ${m(2)}`]),
  },
  "lemon-herb": {
    key: "lemon-herb", dish: (p, m) => (m(0) ? `lemon and herb ${p}` : `herby ${p}`), cuisine: "Mediterranean", taste: "lemon, garlic and dried herbs", ovenOk: true,
    slots: [opt(["lemon"], 25), req("spices", 2), opt(["garlic"], 5)],
    rub: (m) => join([juice(m(0)), the(["spices (dried oregano and thyme, or mixed herbs)"]), m(2) && `the crushed ${m(2)}`]),
  },
  tikka: {
    key: "tikka", dish: (p) => `${p} tikka`, cuisine: "Indian-style", taste: "a spiced yoghurt marinade", ovenOk: true,
    slots: [opt(["greek-yogurt-0"], 40), req("spices", 4), opt(["garlic"], 5), opt(["ginger"], 5), opt(["lemon"], 15)],
    rub: (m) => join([m(0) && `the ${m(0)}`, the(["spices (garam masala, ground cumin, paprika and turmeric)"]), m(2) && `the crushed ${m(2)}`, m(3) && `the grated ${m(3)}`, juice(m(4))]),
  },
  tandoori: {
    key: "tandoori", dish: (p) => `tandoori ${p}`, cuisine: "Indian-style", taste: "a smoky, spiced yoghurt marinade", ovenOk: true,
    slots: [opt(["greek-yogurt-0"], 40), req("spices", 4), opt(["lemon"], 15), opt(["garlic"], 5)],
    rub: (m) => join([m(0) && `the ${m(0)}`, the(["spices (smoked paprika, ground cumin, garam masala and chilli powder)"]), juice(m(2)), m(3) && `the crushed ${m(3)}`]),
  },
  shawarma: {
    key: "shawarma", dish: (p) => `${p} shawarma`, cuisine: "Middle Eastern", taste: "warm cumin and cinnamon spice with garlic yoghurt", ovenOk: true,
    slots: [req("spices", 4), opt(["lemon"], 15), opt(["greek-yogurt-0"], 50), opt(["garlic"], 4)],
    rub: (m) => join([the(["spices (ground cumin, paprika, turmeric and a pinch of cinnamon)"]), juice(m(1)), !m(2) && m(3) && `the crushed ${m(3)}`]),
    sauce: (m) => (m(2) ? `Serve with the ${m(2)} mixed with ${m(3) ? `the crushed ${m(3)} and ` : ""}a pinch of salt.` : ""),
  },
  souvlaki: {
    key: "souvlaki", dish: (p) => `${p} souvlaki`, cuisine: "Greek-style", taste: "lemon, garlic and oregano with tzatziki", ovenOk: true,
    slots: [req("spices", 2), opt(["lemon"], 20), opt(["garlic"], 5), opt(["greek-yogurt-0"], 60), opt(["cucumber"], 50)],
    rub: (m) => join([the(["spices (plenty of dried oregano)"]), juice(m(1)), m(2) && `the crushed ${m(2)}`]),
    sauce: (m) =>
      m(3) ? `Stir ${m(4) ? `the grated ${m(4)} and ` : ""}a pinch of salt into the ${m(3)} for a quick tzatziki, and spoon it over.` : m(4) ? `Serve with the ${m(4)}, diced.` : "",
  },
  moroccan: {
    key: "moroccan", dish: (p) => `Moroccan-style ${p}`, cuisine: "North African-style", taste: "cumin, cinnamon, lemon and a little honey", ovenOk: true,
    slots: [req("spices", 4), opt(["lemon"], 15), opt(["honey"], 6), opt(["garlic"], 5)],
    rub: (m) => join([the(["spices (ground cumin, paprika, turmeric and cinnamon)"]), juice(m(1)), m(2) && `the ${m(2)}`, m(3) && `the crushed ${m(3)}`]),
  },
  bbq: {
    key: "bbq", dish: (p) => `sticky BBQ-style ${p}`, cuisine: "American-style", taste: "smoked paprika, honey and soy", ovenOk: true,
    slots: [req("spices", 3), opt(["honey"], 10), opt(["soy-sauce"], 8), opt(["garlic"], 4)],
    rub: (m) => join([the(["spices (smoked paprika, ground cumin and a pinch of chilli)"]), m(1) && `the ${m(1)}`, m(2) && `the ${m(2)}`, m(3) && `the crushed ${m(3)}`]),
  },
  "lemon-pepper": {
    key: "lemon-pepper", dish: (p, m) => (m(0) ? `lemon pepper ${p}` : `cracked black pepper ${p}`), cuisine: "American-style", taste: "lemon and lots of cracked black pepper", ovenOk: true,
    slots: [opt(["lemon"], 25), req("black-pepper", 1), opt(["garlic"], 5)],
    rub: (m) => join([juice(m(0)), m(0) && "the grated zest", `plenty of the cracked ${m(1)}`, m(2) && `the crushed ${m(2)}`]),
  },
  "garlic-butter": {
    key: "garlic-butter", dish: (p) => `garlic butter ${p}`, cuisine: "French-style", taste: "garlic butter and lemon", ovenOk: true,
    slots: [{ any: ["butter"], grams: 10, min: 5, max: 20, step: 1 }, req("garlic", 6), opt(["lemon"], 15), opt(["spices"], 1)],
    rub: (m) => join([`the melted ${m(0)}`, `the crushed ${m(1)}`, juice(m(2)), m(3) && the(["spices (dried thyme or mixed herbs)"])]),
  },
  pesto: {
    key: "pesto", dish: (p) => `pesto ${p}`, cuisine: "Italian", taste: "basil pesto", ovenOk: true,
    slots: [{ any: ["pesto"], grams: 20, min: 10, max: 30, step: 5 }, opt(["lemon"], 10)],
    rub: (m) => join([`the ${m(0)}`, juice(m(1))]),
  },
  fajita: {
    key: "fajita", dish: (p) => `${p} fajita`, cuisine: "Mexican-style", taste: "smoky cumin, paprika and lime", ovenOk: true,
    slots: [req("spices", 3), opt(["lime", "lemon"], 15)],
    rub: (m) => join([the(["spices (ground cumin, smoked paprika, chilli powder and dried oregano)"]), juice(m(1))]),
  },
  caesar: {
    key: "caesar", dish: (p) => `${p} Caesar`, cuisine: "American-style", taste: "a light yoghurt, lemon, garlic and parmesan dressing", ovenOk: true,
    slots: [{ any: ["parmesan"], grams: 15, min: 5, max: 25 }, opt(["greek-yogurt-0"], 50), opt(["lemon"], 15), opt(["garlic"], 3)],
    rub: (m) => (!m(1) && m(3) ? `the crushed ${m(3)}` : ""),
    sauce: (m) =>
      m(1)
        ? `Whisk the ${m(1)} with ${join([juice(m(2)), m(3) && `the crushed ${m(3)}`, `half the grated ${m(0)}`])} for a quick Caesar dressing, and toss through, finishing with the rest of the ${m(0)}.`
        : m(2) ? `Squeeze over the ${m(2)} juice and finish with the grated ${m(0)}.` : `Finish with the grated ${m(0)}.`,
  },
};

export const profiles = (...keys: string[]) => keys.map((k) => {
  const p = PROFILES[k];
  if (!p) throw new Error(`no profile ${k}`);
  return p;
});
