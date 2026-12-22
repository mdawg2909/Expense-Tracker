/**
 * The recipe template shape, and the cook's helpers every template shares.
 *
 * A template's title and steps are written from the fitted recipe: name(i) is
 * the kitchen name of the food that filled slot i ("" if it dropped out or was
 * fitted to 0 g) and food(i) is its id, so a step can say the right thing for
 * whichever food filled the slot (couscous is soaked, quinoa is simmered).
 */
import type { RecipeStep } from "../types";

export interface Amount {
  grams: number;
  min?: number;
  max?: number; // present means the fitter may change it
  step?: number;
}

/** One slot in a recipe: the first of `any` that is on hand fills it. */
export interface Slot extends Amount {
  any: string[];
  optional?: boolean; // drop it rather than buy it
  /** Amounts for a food that is weighed differently here (wraps come in 62 g, rice in grams). */
  by?: Record<string, Amount>;
  /** Try every food on hand for this slot and keep the one that fits best, not just the first (rice or cauliflower rice). */
  best?: boolean;
}

export type Meal = "breakfast" | "lunch" | "dinner";
export type Cuisine =
  | "British" | "Italian" | "Mexican-style" | "Indian-style" | "East Asian-style" | "Thai-style" | "Mediterranean"
  | "Middle Eastern" | "Spanish-style" | "Portuguese-style" | "North African-style" | "Greek-style" | "American-style"
  | "Caribbean-style" | "French-style";

export type Name = (i: number) => string;
export type Steps = (RecipeStep | false)[];

export interface Template {
  id: string;
  title: (name: Name, food: Name) => string;
  summary: string;
  minutes: number; // start to plate, the longest chain of steps plus prep
  meal: Meal[];
  cuisine: Cuisine;
  sweet?: boolean; // not seasoned with salt
  slots: Slot[];
  /** Written from the fitted recipe: name(i) is "" for a slot that dropped out or was fitted to 0 g. */
  steps: (name: Name, food: Name) => Steps;
}

/** The amounts a slot uses for one food. */
export const slotFor = (slot: Slot, foodId: string): Amount => {
  const o = slot.by?.[foodId];
  return o ? { grams: o.grams, min: o.min, max: o.max, step: o.step } : { grams: slot.grams, min: slot.min, max: slot.max, step: slot.step };
};

/** Kitchen names for titles and steps: "beef mince", not "Lean beef mince 5%". */
const KITCHEN: Record<string, string> = {
  "chicken-breast": "chicken", "chicken-thigh": "chicken thighs", "beef-mince-5": "beef mince", "beef-mince-10": "beef mince", "turkey-mince": "turkey mince", salmon: "salmon", cod: "cod",
  "tuna-water": "tuna", eggs: "eggs", tofu: "tofu", prawns: "prawns", chickpeas: "chickpeas", "kidney-beans": "kidney beans", lentils: "red lentils",
  "greek-yogurt-0": "Greek yoghurt", "milk-semi": "milk", cheddar: "cheddar", "cottage-cheese": "cottage cheese", feta: "feta",
  "basmati-rice": "rice", oats: "oats", "wholewheat-pasta": "wholewheat pasta", pasta: "pasta", "sweet-potato": "sweet potato", potatoes: "potatoes",
  "wholemeal-bread": "wholemeal bread", "white-bread": "bread", ham: "ham", muesli: "muesli", "baked-beans": "baked beans", "tortilla-wraps": "wraps", couscous: "couscous", quinoa: "quinoa",
  broccoli: "broccoli", spinach: "spinach", "red-onion": "onion", "chopped-tomatoes": "chopped tomatoes", peas: "peas", "red-pepper": "red pepper",
  carrots: "carrots", mushrooms: "mushrooms", tomatoes: "tomatoes", courgette: "courgette", garlic: "garlic",
  bananas: "banana", apples: "apple", blueberries: "blueberries", avocado: "avocado", lemon: "lemon",
  "olive-oil": "oil", butter: "butter", "peanut-butter": "peanut butter", honey: "honey", "soy-sauce": "soy sauce",
  salt: "salt", "black-pepper": "black pepper", spices: "spices", "stock-cube": "stock cube",
  "egg-noodles": "egg noodles", "rice-noodles": "rice noodles", pitta: "pitta", naan: "naan", mozzarella: "mozzarella", parmesan: "parmesan",
  "cream-cheese-light": "light soft cheese", "coconut-milk-light": "coconut milk", cashews: "cashews", pesto: "pesto", sweetcorn: "sweetcorn",
  "green-beans": "green beans", cauliflower: "cauliflower", "butternut-squash": "butternut squash", lettuce: "lettuce", cucumber: "cucumber",
  "spring-onions": "spring onions", ginger: "ginger", coriander: "coriander", lime: "lime", pineapple: "pineapple", "curry-paste": "curry paste",
  "mango-chutney": "mango chutney",
};
export const kitchenName = (id: string, fallback = id) => KITCHEN[id] ?? fallback.toLowerCase();

// ---------------------------------------------------------------------------
// Words

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "a", "a and b", "a, b and c", skipping blanks. */
export const join = (xs: (string | false | undefined)[]) => {
  const a = xs.filter((x): x is string => !!x);
  return a.length <= 1 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`;
};
/** "the a, b and c" or "". */
export const the = (xs: (string | false | undefined)[]) => (join(xs) ? `the ${join(xs)}` : "");
/** "in the oil", "in the butter", or a dry non-stick pan when the fat was fitted out. */
export const inFat = (fat: string) => (fat ? `in the ${fat}` : "in a non-stick pan");
/** "season with salt and black pepper" */
export const season = (salt: string, pepper = "") => (salt ? `season with ${join([salt, pepper])}` : pepper ? `season with ${pepper}` : "season");
/** Leading clause joined to a sentence: "X, then y" when x is there, else "Y". */
export const thenRest = (first: string, rest: string) => (first ? `${first}, then ${rest}` : cap(rest));

// ---------------------------------------------------------------------------
// Common slots

export const SALT: Slot = { any: ["salt"], grams: 1 };
export const PEPPER: Slot = { any: ["black-pepper"], grams: 0.5, optional: true };
export const GARLIC: Slot = { any: ["garlic"], grams: 6, optional: true };
export const LEMON: Slot = { any: ["lemon"], grams: 20, optional: true };
export const STOCK: Slot = { any: ["stock-cube"], grams: 5, optional: true };
export const oil = (grams = 10, max = 25): Slot => ({ any: ["olive-oil"], grams, min: 0, max, step: 1 });
export const onion = (grams = 60): Slot => ({ any: ["red-onion"], grams, optional: true });
export const spices = (grams = 3, optional = false): Slot => ({ any: ["spices"], grams, optional });

export const POULTRY = ["chicken-breast", "chicken-thigh"];
export const MINCE = ["beef-mince-5", "beef-mince-10", "turkey-mince"];
export const GRAIN = ["basmati-rice", "quinoa", "couscous"];
export const PASTA = ["pasta", "wholewheat-pasta"];
/** Raw grams per serving for meat and fish. */
export const MEAT = { grams: 160, min: 100, max: 250 };
export const DRY = { grams: 75, min: 40, max: 130 }; // rice, pasta, couscous, quinoa
export const CAULI_RICE: Amount = { grams: 150, min: 100, max: 250 };
export const WRAPS: Amount = { grams: 124, min: 62, max: 186, step: 62 };
export const BREAD: Amount = { grams: 80, min: 40, max: 120, step: 40 };
export const EGGS: Amount = { grams: 100, min: 50, max: 150, step: 50 };

// ---------------------------------------------------------------------------
// Cooking a starch: the right method and time for whichever one filled the slot

/** Cook a grain or pasta to serve alongside. `stock` is the stock cube's name if it is in the recipe. */
export function cookStarch(id: string, name: string, salt = "salt", stock = ""): RecipeStep {
  const water = salt ? "salted water" : "water";
  switch (id) {
    case "basmati-rice":
      return { text: `Rinse the ${name}, then simmer it in twice its volume of ${water} with a lid on for 12 minutes. Leave it covered off the heat until needed.`, minutes: 12 };
    case "quinoa":
      return { text: `Rinse the ${name}, then simmer it in twice its volume of ${water} for 15 minutes, until the grains show a little white tail. Drain off any water left.`, minutes: 15 };
    case "couscous":
      return { text: `Put the ${name} in a bowl, pour over 1½ times its volume of boiling ${stock ? "water with the stock cube crumbled in" : water}, cover and leave for 5 minutes. Fluff it up with a fork.`, minutes: 5 };
    case "pasta":
      return { text: `Boil the ${name} in plenty of ${water} for 10 minutes, until just tender. Save a mugful of the water, then drain.`, minutes: 10 };
    case "wholewheat-pasta":
      return { text: `Boil the ${name} in plenty of ${water} for 11 minutes, until just tender. Save a mugful of the water, then drain.`, minutes: 11 };
    case "egg-noodles":
      return { text: `Cook the ${name} in a pan of boiling water for 4 minutes, until tender, then drain and rinse briefly under the cold tap so they don't stick.`, minutes: 4 };
    case "rice-noodles":
      return { text: `Put the ${name} in a bowl, cover with just-boiled water and leave for 6 minutes, until soft, then drain and rinse under the cold tap.`, minutes: 6 };
    case "tortilla-wraps":
      return { text: `Warm the ${name} one at a time in a dry frying pan for 30 seconds a side, then wrap them in a clean tea towel.`, minutes: 2 };
    case "wholemeal-bread": case "white-bread":
      return { text: `Toast the ${name}.`, minutes: 3 };
    case "cauliflower":
      return { text: `Grate the ${name} on the coarse side of a box grater and stir-fry in a dry non-stick pan for 4–5 minutes, until just tender${salt ? `, with a pinch of ${salt}` : ""}.`, minutes: 5 };
    default:
      throw new Error(`cookStarch: no method for ${id}`);
  }
}

/** Pasta for a bake: 2 minutes short, as it finishes in the oven. */
export function parboilPasta(id: string, name: string): RecipeStep {
  const m = id === "wholewheat-pasta" ? 9 : 8;
  if (!PASTA.includes(id)) throw new Error(`parboilPasta: ${id}`);
  return { text: `Boil the ${name} in plenty of salted water for ${m} minutes, 2 minutes less than usual, as it finishes in the oven.`, minutes: m };
}

// ---------------------------------------------------------------------------
// Protein, with a doneness cue for each

/** "toss with the spices (…) and the lemon juice, and season with salt and black pepper" */
export const coat = (rub: string, salt: string, pepper = "") => (rub ? `toss with ${rub}, and ${season(salt, pepper)}` : season(salt, pepper));

const CUT_PIECES: Record<string, (n: string) => string> = {
  "chicken-breast": (n) => `Cut the ${n} into bite-sized pieces`,
  "chicken-thigh": (n) => `Cut the ${n} into bite-sized pieces`,
  prawns: (n) => `Pat the ${n} dry`,
  tofu: (n) => `Pat the ${n} dry with kitchen paper and cut it into 2 cm cubes`,
  salmon: (n) => `Cut the ${n} into large chunks`,
};
const FRY_PIECES: Record<string, (pan: string, n: string) => RecipeStep> = {
  "chicken-breast": (pan) => ({ text: `Fry ${pan} over a medium-high heat for 6–8 minutes, turning, until golden and cooked through with no pink.`, minutes: 8 }),
  "chicken-thigh": (pan) => ({ text: `Fry ${pan} over a medium-high heat for 8–10 minutes, turning, until golden and cooked through with no pink.`, minutes: 10 }),
  prawns: (pan) => ({ text: `Fry ${pan} over a high heat for 2–3 minutes, turning once, until pink all over.`, minutes: 3 }),
  tofu: (pan) => ({ text: `Fry ${pan} over a medium-high heat for 8–10 minutes, turning, until golden and crisp.`, minutes: 10 }),
  salmon: (pan, n) => ({ text: `Fry ${pan} over a medium-high heat for 4–5 minutes, turning gently, until the ${n} flakes easily.`, minutes: 5 }),
};

/** Cut into pieces, coat, and fry until done. `how` is the coating clause from coat(). */
export function pieces(id: string, name: string, fat: string, how = ""): RecipeStep {
  if (!CUT_PIECES[id]) throw new Error(`pieces: no method for ${id}`);
  const fry = FRY_PIECES[id](inFat(fat), name);
  return { text: `${CUT_PIECES[id](name)}${how ? `, ${how}` : ""}. ${fry.text}`, minutes: fry.minutes };
}

/** Brown mince in a pan, breaking it up. `with` goes in alongside ("the onion"). */
export function brownMince(id: string, name: string, fat: string, withWhat = ""): RecipeStep {
  if (!MINCE.includes(id)) throw new Error(`brownMince: ${id}`);
  return { text: `Add the ${name}${withWhat ? ` ${withWhat}` : ""} and fry ${fat ? "" : "in a non-stick pan "}over a high heat for 6–8 minutes, breaking it up with a spoon, until browned with no pink left.`.replace("  ", " "), minutes: 8 };
}

/** Fry a whole breast, thigh, fillet or slab until done. */
export function panFry(id: string, name: string, fat: string, how = ""): RecipeStep {
  const pan = inFat(fat);
  const h = how ? `, ${how}` : "";
  switch (id) {
    case "chicken-breast":
      return { text: `Bash the ${name} between two sheets of baking paper to an even thickness${h}. Fry ${pan} over a medium heat for 5–6 minutes a side, until cooked through with no pink in the middle.`, minutes: 12 };
    case "chicken-thigh":
      return { text: `Open out the ${name}${h}. Fry ${pan} over a medium heat for 6–7 minutes a side, until golden and cooked through with no pink.`, minutes: 14 };
    case "salmon":
      return { text: `Pat the ${name} dry${h}. Fry it skin-side down ${pan} over a medium-high heat for 4 minutes, then turn and cook for 2–3 minutes more, until it flakes easily.`, minutes: 7 };
    case "cod":
      return { text: `Pat the ${name} dry${h}. Fry ${pan} over a medium-high heat for 3 minutes, then turn carefully and cook for 2–3 minutes more, until it flakes easily.`, minutes: 6 };
    case "tofu":
      return { text: `Pat the ${name} dry and cut it into 1 cm slabs${h}. Fry ${pan} over a medium-high heat for 4 minutes a side, until golden and crisp.`, minutes: 8 };
    default:
      throw new Error(`panFry: no method for ${id}`);
  }
}

/** Oven time and doneness cue for a whole piece at 200°C (180°C fan) or hotter. */
export const ROAST: Record<string, { minutes: number; cue: (n: string) => string }> = {
  "chicken-breast": { minutes: 22, cue: (n) => `until the ${n} is cooked through with no pink in the middle` },
  "chicken-thigh": { minutes: 25, cue: (n) => `until the ${n} are cooked through with no pink` },
  salmon: { minutes: 12, cue: (n) => `until the ${n} flakes easily` },
  cod: { minutes: 12, cue: (n) => `until the ${n} flakes easily` },
  tofu: { minutes: 20, cue: (n) => `until the ${n} is golden and crisp at the edges` },
  prawns: { minutes: 7, cue: (n) => `until the ${n} are pink all over` },
};
export const roastOf = (id: string) => {
  const r = ROAST[id];
  if (!r) throw new Error(`roast: no method for ${id}`);
  return r;
};

// ---------------------------------------------------------------------------
// Vegetables

/** How to cut each vegetable before it is cooked. */
const CUT: Record<string, (n: string) => string> = {
  broccoli: (n) => `cut the ${n} into small florets`,
  "red-pepper": (n) => `slice the ${n}`,
  mushrooms: (n) => `slice the ${n}`,
  carrots: (n) => `cut the ${n} into thin matchsticks`,
  courgette: (n) => `halve and slice the ${n}`,
  tomatoes: (n) => `halve the ${n}`,
  "red-onion": (n) => `slice the ${n}`,
  garlic: (n) => `crush the ${n}`,
  "green-beans": (n) => `trim the ${n}`,
  cauliflower: (n) => `cut the ${n} into small florets`,
  "spring-onions": (n) => `slice the ${n}`,
  "butternut-squash": (n) => `peel the ${n} and cut it into 2 cm cubes`,
  lettuce: (n) => `shred the ${n}`,
  cucumber: (n) => `dice the ${n}`,
  ginger: (n) => `grate the ${n}`,
  coriander: (n) => `chop the ${n}`,
};
/** "Cut the broccoli into small florets and slice the onion." or "" when nothing needs cutting. */
export const prep = (...items: [id: string, name: string][]) => {
  const xs = items.filter(([id, n]) => n && CUT[id]).map(([id, n]) => CUT[id](n));
  return xs.length ? `${cap(join(xs))}.` : "";
};

/** Minutes each vegetable needs in a hot pan (stir-fry, sauté). */
export const PAN_MINUTES: Record<string, number> = {
  broccoli: 4, "red-pepper": 4, mushrooms: 5, carrots: 3, courgette: 4, peas: 3, spinach: 1, tomatoes: 2, "red-onion": 5,
  "green-beans": 4, cauliflower: 6, sweetcorn: 2, "spring-onions": 1,
};
/** "Cut the broccoli into small florets. Add it to the pan and stir-fry for 4 minutes, until just tender." */
export function stirFryVeg(ids: [id: string, name: string][], where = "the pan"): RecipeStep | false {
  const xs = ids.filter(([, n]) => n);
  if (!xs.length) return false;
  const m = Math.max(...xs.map(([id]) => PAN_MINUTES[id] ?? NaN));
  if (Number.isNaN(m)) throw new Error(`stirFryVeg: ${xs.map(([id]) => id).join(", ")}`);
  const cut = prep(...xs);
  return { text: `${cut ? `${cut} ` : ""}Add ${the(xs.map(([, n]) => n))} to ${where} and stir-fry for ${m} minutes, until just tender.`, minutes: m };
}
/** A shifted namer: a profile's own slots start at `at`. */
export const shift = (n: Name, at: number): Name => (j: number) => n(at + j);

/** Steam greens in a covered pan with a splash of water. */
export function steamGreens(id: string, name: string): RecipeStep {
  switch (id) {
    case "broccoli":
      return { text: `Cut the ${name} into florets and steam in a covered pan with a splash of water for 4 minutes, until just tender.`, minutes: 4 };
    case "peas":
      return { text: `Cook the ${name} in a covered pan with a splash of water for 3 minutes.`, minutes: 3 };
    case "spinach":
      return { text: `Wilt the ${name} in a covered pan with a splash of water for 1 minute.`, minutes: 1 };
    case "courgette":
      return { text: `Slice the ${name} and steam in a covered pan with a splash of water for 4 minutes.`, minutes: 4 };
    case "green-beans":
      return { text: `Trim the ${name} and steam in a covered pan with a splash of water for 4 minutes, until just tender.`, minutes: 4 };
    case "cauliflower":
      return { text: `Cut the ${name} into florets and steam in a covered pan with a splash of water for 5 minutes.`, minutes: 5 };
    case "sweetcorn":
      return { text: `Warm the ${name} in a covered pan with a splash of water for 2 minutes.`, minutes: 2 };
    default:
      throw new Error(`steamGreens: no method for ${id}`);
  }
}

// ---------------------------------------------------------------------------
// Titles and serving

/** The protein word a title uses: "chicken", not "chicken thighs". */
const NOUN: Record<string, string> = {
  "chicken-breast": "chicken", "chicken-thigh": "chicken", tofu: "tofu", prawns: "prawn", salmon: "salmon", cod: "cod", "tuna-water": "tuna",
  "turkey-mince": "turkey", "beef-mince-5": "beef", "beef-mince-10": "beef", eggs: "egg", chickpeas: "chickpea", "kidney-beans": "bean", lentils: "lentil",
};
export const noun = (id: string) => NOUN[id] ?? kitchenName(id);
/** "rice", "quinoa", "couscous" for a bowl title. */
export const grainWord = (id: string) => (id === "basmati-rice" ? "rice" : kitchenName(id));

/** "Meanwhile, cut the chicken…": the step runs alongside the one before. */
export const meanwhile = (s: RecipeStep): RecipeStep => ({ ...s, text: `Meanwhile, ${s.text.charAt(0).toLowerCase()}${s.text.slice(1)}` });

/** How raw salad things are cut to serve. */
const RAW: Record<string, (n: string) => string> = {
  tomatoes: (n) => `slice the ${n}`, cucumber: (n) => `slice the ${n}`, "red-pepper": (n) => `thinly slice the ${n}`, carrots: (n) => `grate the ${n}`,
  lettuce: (n) => `shred the ${n}`, "red-onion": (n) => `thinly slice the ${n}`, "spring-onions": (n) => `slice the ${n}`, avocado: (n) => `slice the ${n}`,
};
/** "Slice the tomatoes and grate the carrots." or "". */
export const rawPrep = (...items: [id: string, name: string][]) => {
  const xs = items.filter(([id, n]) => n && RAW[id]).map(([id, n]) => RAW[id](n));
  return xs.length ? `${cap(join(xs))}.` : "";
};

/** Warm a bread to serve: wraps in a dry pan, pitta toasted, naan in a pan. */
export function warmBread(id: string, name: string): RecipeStep {
  switch (id) {
    case "tortilla-wraps":
      return { text: `Warm each of the ${name} in a dry frying pan for 30 seconds a side.`, minutes: 2 };
    case "pitta":
      return { text: `Warm the ${name} in a toaster or a dry frying pan for 1–2 minutes, then split it open.`, minutes: 2 };
    case "naan":
      return { text: `Warm the ${name} in a dry frying pan for 1 minute a side.`, minutes: 2 };
    case "wholemeal-bread": case "white-bread":
      return { text: `Toast the ${name}.`, minutes: 3 };
    default:
      throw new Error(`warmBread: ${id}`);
  }
}
export const PITTA: Amount = { grams: 60, min: 60, max: 120, step: 60 };
export const NAAN: Amount = { grams: 65, min: 65, max: 130, step: 65 };

/** Build a family: one template per variant, ids "family.variant". */
export const family = <V,>(fam: string, variants: V[], make: (v: V) => Omit<Template, "id"> & { key: string }): Template[] =>
  variants.map((v) => {
    const { key, ...t } = make(v);
    return { id: `${fam}.${key}`, ...t };
  });

/** "is" or "are" for a kitchen name: "the chicken is", "the prawns are". */
export const isAre = (n: string) => (/s$/.test(n) ? "are" : "is");

/** Clauses joined into one sentence, capitalised with a full stop, or "" when all are blank. */
export const sentence = (xs: (string | false | undefined)[]) => (join(xs) ? `${cap(join(xs))}.` : "");

/**
 * Cook the main protein in a pan, whatever it is, with its doneness cue:
 * pieces for chicken, prawns, tofu and salmon, mince browned, cod in fillets,
 * pulses warmed through. `rub` is the coating clause ("the spices (…)").
 */
export function cookMain(id: string, name: string, fat: string, rub: string, salt: string, pepper = ""): RecipeStep {
  switch (id) {
    case "chicken-breast": case "chicken-thigh": case "prawns": case "tofu": case "salmon":
      return pieces(id, name, fat, coat(rub, salt, pepper));
    case "beef-mince-5": case "beef-mince-10": case "turkey-mince":
      return { text: `Fry the ${name} ${inFat(fat)} over a high heat for 6–8 minutes, breaking it up with a spoon, until browned with no pink left. Stir in ${rub || "a splash of water"} for 1 minute and ${season(salt, pepper)}.`, minutes: 9 };
    case "cod":
      return panFry(id, name, fat, rub ? `${coat(rub, salt, pepper).replace(/^toss with/, "rub with")}` : season(salt, pepper));
    case "chickpeas": case "kidney-beans":
      return { text: `Warm the drained ${name} ${inFat(fat)} with ${rub || "a splash of water"} for 3–4 minutes, crushing a few with a fork, and ${season(salt, pepper)}.`, minutes: 4 };
    default:
      throw new Error(`cookMain: no method for ${id}`);
  }
}
