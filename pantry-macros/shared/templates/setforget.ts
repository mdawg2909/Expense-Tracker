/**
 * Set-and-forget traybakes: chicken thigh fillets, a root and two vegetables
 * on one tray, all in at the start, one 35-minute timer. Thighs only: breast
 * is dry long before a potato is done. The root is cut small so it keeps pace,
 * and anything that burns or splits (honey, yoghurt, cheese, lime) goes on
 * after the oven.
 */
import { join, PEPPER, SALT, sentence, shift, type Cuisine, type Name, type Slot, type Template } from "./kit";

const ROAST = 35;
const req = (any: string[], grams: number): Slot => ({ any, grams });
const opt = (any: string[], grams: number): Slot => ({ any, grams, optional: true });
const amt = (any: string[], grams: number, min: number, max: number, step?: number): Slot => ({ any, grams, min, max, ...(step ? { step } : {}) });

const THIGHS = amt(["chicken-thigh"], 240, 150, 280);
const roots = (...any: string[]): Slot => ({ ...amt(any, 330, 150, 400), by: { "butternut-squash": { grams: 280, min: 150, max: 300 } } });
const POTATO = roots("potatoes", "sweet-potato");
const SWEET = roots("sweet-potato", "potatoes");
const OIL = amt(["olive-oil"], 14, 5, 25, 1);
const ONION = opt(["red-onion"], 90);
const PEPPERS = opt(["red-pepper", "courgette"], 120);
const YOGHURT = amt(["greek-yogurt-0"], 70, 30, 150);
const GARLIC = opt(["garlic"], 6);
const spice = (grams = 4): Slot => req(["spices"], grams);

/** How each thing is cut to be done in 35 minutes. */
const CUT: Record<string, (n: string) => string> = {
  potatoes: (n) => `cut the ${n} into 2 cm chunks`,
  "sweet-potato": (n) => `cut the ${n} into 3 cm chunks`,
  "butternut-squash": (n) => `peel the ${n} and cut it into 2 cm chunks`,
  "red-pepper": (n) => `cut the ${n} into thick strips`,
  "red-onion": (n) => `cut the ${n} into wedges`,
  courgette: (n) => `cut the ${n} into 3 cm chunks`,
  carrots: (n) => `cut the ${n} into 1 cm slices`,
  cauliflower: (n) => `break the ${n} into florets`,
  tomatoes: (n) => `halve the ${n}`,
  chickpeas: (n) => `drain the ${n}`,
};

interface Bake {
  key: string;
  title: (n: Name) => string; // n(1) is the root, n(2) and n(3) the vegetables
  summary: string;
  cuisine: Cuisine;
  root: Slot;
  veg: [Slot, Slot];
  extras: Slot[];
  /** What goes on before the oven, beside the oil and salt. */
  rub: (m: Name) => (string | false)[];
  /** What goes on after it. */
  finish: (m: Name) => string;
}

const crushed = (g: string) => g && `the crushed ${g}`;
const juice = (l: string) => l && `the ${l} juice`;

const BAKES: Bake[] = [
  {
    key: "smoky-paprika", cuisine: "Spanish-style", title: (n) => `smoky paprika chicken with ${join([n(1), n(2)])}`,
    summary: "Smoked paprika chicken whose juices baste everything under it, brightened with lemon at the end.",
    root: POTATO, veg: [PEPPERS, ONION], extras: [spice(4), GARLIC, req(["lemon"], 20)],
    rub: (m) => [m(0) && "the spices (smoked paprika and dried oregano)", crushed(m(1))],
    finish: (m) => `Squeeze over the ${m(2)} and toss everything in the juices on the tray.`,
  },
  {
    key: "greek-lemon-feta", cuisine: "Greek-style", title: (n) => `Greek-style chicken with lemon ${n(1)} and feta`,
    summary: "Lemon and oregano roasted right through the whole tray, with salty feta crumbled on while it is hot.",
    root: POTATO, veg: [opt(["courgette", "red-pepper"], 120), ONION], extras: [spice(3), GARLIC, req(["lemon"], 30), amt(["feta"], 30, 10, 50)],
    rub: (m) => ["the spices (dried oregano and thyme)", crushed(m(1)), juice(m(2))],
    finish: (m) => `Crumble over the ${m(3)} while the tray is hot, so it softens.`,
  },
  {
    key: "aloo-gobi", cuisine: "Indian-style", title: (n) => `aloo gobi chicken with ${join([n(1), n(2)])}`,
    summary: "The curry-house side dish turned into dinner: crisp golden edges, garam masala and cool yoghurt.",
    root: POTATO, veg: [opt(["cauliflower", "carrots"], 150), ONION], extras: [spice(5), GARLIC, opt(["ginger"], 6), YOGHURT],
    rub: (m) => ["the spices (garam masala, ground cumin and turmeric)", crushed(m(1)), m(2) && `the grated ${m(2)}`],
    finish: (m) => `Stir a pinch of salt into the ${m(3)} and spoon it over.`,
  },
  {
    key: "curry-chickpea", cuisine: "Indian-style", title: (n) => `curry-roasted chicken with ${join([n(1), n(2)])}`,
    summary: "Curry paste does all the seasoning, and the chickpeas go crunchy at the edges. The most filling one here.",
    root: POTATO, veg: [amt(["chickpeas"], 100, 50, 240), PEPPERS], extras: [req(["curry-paste"], 25), spice(2), YOGHURT, opt(["coriander"], 8)],
    rub: (m) => [`the ${m(0)}`, "the spices (turmeric)"],
    finish: (m) => `Spoon over the ${m(2)}${m(3) ? ` and scatter with the chopped ${m(3)}` : ""}.`,
  },
  {
    key: "fajita", cuisine: "Mexican-style", title: (n) => `fajita chicken with ${join([n(1), n(2)])}`,
    summary: "Everything good about fajitas with no frying: charred edges, smoky cumin, a sharp squeeze and cold yoghurt.",
    root: SWEET, veg: [opt(["red-pepper", "courgette"], 150), ONION], extras: [spice(4), req(["lime", "lemon"], 20), YOGHURT],
    rub: () => ["the spices (ground cumin, smoked paprika and chilli powder)"],
    finish: (m) => `Squeeze over the ${m(1)} and serve with the ${m(2)}.`,
  },
  {
    key: "herb-roast", cuisine: "British", title: (n) => `herby roast chicken with ${join([n(1), n(2)])}`,
    summary: "A Sunday roast for a weeknight: garlic and herb thighs, with everything else roasted in the same juices.",
    root: POTATO, veg: [opt(["carrots", "cauliflower"], 130), ONION], extras: [spice(3), req(["garlic"], 8), opt(["butter"], 8)],
    rub: (m) => ["the spices (dried rosemary, or dried thyme)", crushed(m(1))],
    finish: (m) => (m(2) ? `Dot over the ${m(2)} and toss until it melts into a glossy gravy with the juices.` : "Toss everything in the juices on the tray, which are all the gravy it needs."),
  },
  {
    key: "tomato-mozzarella", cuisine: "Italian", title: (n) => `pizza-style chicken with ${n(1)} and mozzarella`,
    summary: "Tomatoes cook down into their own sauce around the chicken, with mozzarella melting on top at the end.",
    root: POTATO, veg: [req(["tomatoes"], 180), opt(["courgette", "red-pepper"], 100)], extras: [spice(3), GARLIC, amt(["mozzarella"], 45, 20, 80)],
    rub: (m) => ["the spices (dried oregano and a pinch of chilli flakes)", crushed(m(1))],
    finish: (m) => `Tear over the ${m(2)} straight away, so the heat of the tray melts it.`,
  },
  {
    key: "garlic-parmesan", cuisine: "Italian", title: (n) => `garlic parmesan chicken with ${join([n(1), n(2)])}`,
    summary: "Garlic and herb chicken, with the whole tray tossed in parmesan while it is too hot to touch.",
    root: POTATO, veg: [opt(["courgette", "cauliflower"], 150), ONION], extras: [spice(3), req(["garlic"], 9), amt(["parmesan"], 15, 8, 25, 1)],
    rub: (m) => ["the spices (mixed herbs)", crushed(m(1))],
    finish: (m) => `Grate over the ${m(2)} and toss, so it clings to everything while it is hot.`,
  },
  {
    key: "honey-soy", cuisine: "East Asian-style", title: (n) => `sticky honey and soy chicken with ${join([n(1), n(2)])}`,
    summary: "Glazed on the hot tray after the oven, so the honey goes sticky and never burns.",
    root: SWEET, veg: [PEPPERS, ONION], extras: [spice(2), GARLIC, opt(["ginger"], 6), req(["soy-sauce"], 18), amt(["honey"], 12, 5, 20, 1), opt(["spring-onions"], 20)],
    rub: (m) => ["the spices (Chinese five-spice, or chilli flakes)", crushed(m(1)), m(2) && `the grated ${m(2)}`],
    finish: (m) => `Pour over the ${m(3)} and ${m(4)} and turn the chicken in it until glossy.${m(5) ? ` Scatter with the sliced ${m(5)}.` : ""}`,
  },
  {
    key: "peanut-lime", cuisine: "Thai-style", title: (n) => `peanut and lime chicken with ${join([n(1), n(2)])}`,
    summary: "Curry-spiced roast chicken under a sharp peanut sauce you stir together in a mug.",
    root: SWEET, veg: [opt(["red-pepper", "carrots"], 130), ONION], extras: [spice(3), GARLIC, amt(["peanut-butter"], 20, 10, 35), req(["soy-sauce"], 12), req(["lime"], 20)],
    rub: (m) => ["the spices (curry powder)", crushed(m(1))],
    finish: (m) => `Stir the ${m(2)}, ${m(3)} and ${m(4)} juice with a splash of hot water until smooth and just pourable, then spoon it over.`,
  },
  {
    key: "turmeric-yoghurt", cuisine: "Middle Eastern", title: (n) => `golden turmeric chicken with ${join([n(1), n(2)])}`,
    summary: "Warm turmeric, cumin and cinnamon, with cold salted yoghurt to spoon over.",
    root: POTATO, veg: [opt(["cauliflower", "carrots"], 150), ONION], extras: [spice(4), req(["lemon"], 20), YOGHURT, opt(["cucumber"], 60)],
    rub: (m) => ["the spices (ground cumin, turmeric and a little cinnamon)", juice(m(1))],
    finish: (m) => `Stir ${m(3) ? `the diced ${m(3)} and ` : ""}a pinch of salt into the ${m(2)} and serve it on the side.`,
  },
  {
    key: "squash-feta", cuisine: "Mediterranean", title: (n) => `thyme chicken with ${join([n(1), n(2)])}`,
    summary: "Crunchy chickpeas, herby chicken and salty feta: just as good cold for lunch the next day.",
    root: roots("butternut-squash", "sweet-potato", "potatoes"), veg: [amt(["chickpeas"], 150, 80, 240), ONION], extras: [spice(3), GARLIC, amt(["feta"], 25, 10, 50), opt(["lemon"], 15)],
    rub: (m) => ["the spices (dried thyme and paprika)", crushed(m(1))],
    finish: (m) => `Crumble over the ${m(2)}${m(3) ? ` and squeeze over the ${m(3)}` : ""}.`,
  },
  {
    key: "island-curry", cuisine: "Caribbean-style", title: (n) => `island curry chicken with ${join([n(1), n(2)])}`,
    summary: "Curry powder and thyme with a gentle heat, sharpened with citrus at the end.",
    root: SWEET, veg: [PEPPERS, ONION], extras: [spice(5), GARLIC, req(["lime", "lemon"], 20), opt(["spring-onions"], 20)],
    rub: (m) => ["the spices (curry powder, dried thyme and a pinch of cayenne)", crushed(m(1))],
    finish: (m) => `Squeeze over the ${m(2)}${m(3) ? ` and scatter with the sliced ${m(3)}` : ""}.`,
  },
  {
    key: "pesto-tomato", cuisine: "Italian", title: (n) => `pesto chicken with roast tomatoes and ${n(1)}`,
    summary: "Pesto goes on after the oven, stirred through the soft roast tomatoes, so it stays green and tastes of basil.",
    root: POTATO, veg: [req(["tomatoes"], 160), ONION], extras: [spice(2), GARLIC, amt(["pesto"], 20, 10, 30)],
    rub: (m) => ["the spices (mixed herbs)", crushed(m(1))],
    finish: (m) => `Add the ${m(2)} and toss until everything is coated.`,
  },
];

const B = 7;
export const SET_FORGET_TEMPLATES: Template[] = BAKES.map((b) => ({
  id: `set-forget.${b.key}`,
  title: (n) => b.title(n),
  summary: b.summary,
  minutes: ROAST + 10,
  meal: ["dinner"],
  cuisine: b.cuisine,
  slots: [THIGHS, b.root, ...b.veg, OIL, SALT, PEPPER, ...b.extras],
  steps: (n, f) => {
    const m = shift(n, B);
    const cuts = sentence([1, 2, 3].map((i) => n(i) && CUT[f(i)](n(i))));
    const golden = `the ${n(1)} ${/s$/.test(n(1)) ? "are" : "is"} golden and soft`;
    return [
      { text: `Heat the oven to 220°C (200°C fan). ${cuts}` },
      { text: `Tip it all onto a large roasting tray with the ${n(0)}, the ${n(4)}, ${join([...b.rub(m), "a good pinch of salt", n(6) && `a grind of ${n(6)}`])}. Toss with your hands until coated, then spread out in one layer with the chicken on top.` },
      { text: `Roast the ${n(1)} and chicken for ${ROAST} minutes, until ${golden} and the chicken is cooked through with no pink. There is nothing to do until the timer goes.`, minutes: ROAST },
      { text: b.finish(m) },
    ];
  },
}));
