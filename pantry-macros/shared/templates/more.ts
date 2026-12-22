/**
 * A second round of everyday dishes people really cook: low-carb plates built
 * on cheese, eggs, avocado and oil, lean dishes for a cut, one-pot suppers
 * from a small shop, and a good many from the Mediterranean, Middle East,
 * North Africa, Spain, Portugal, France and the Caribbean. Every dish is its
 * own family, written for whichever foods fill its slots.
 */
import type { RecipeStep } from "../types";
import {
  cap, cookMain, cookStarch, DRY, grainWord, inFat, join, meanwhile, MINCE, panFry, PASTA, PEPPER, POULTRY, prep, rawPrep, SALT, season, sentence, the, warmBread,
  type Cuisine, type Meal, type Name, type Slot, type Steps, type Template,
} from "./kit";

const opt = (any: string[], grams: number, extra: Partial<Slot> = {}): Slot => ({ any, grams, optional: true, ...extra });
const req = (any: string[], grams: number, extra: Partial<Slot> = {}): Slot => ({ any, grams, ...extra });
/** A scalable amount: starts at `grams`, the fitter may move it between `min` and `max`. */
const amt = (any: string[], grams: number, min: number, max: number, extra: Partial<Slot> = {}): Slot => ({ any, grams, min, max, ...extra });
/** A fat that can fit out to nothing. */
const fat = (any: string[], grams: number, max: number, extra: Partial<Slot> = {}): Slot => ({ any, grams, min: 0, max, step: 1, ...extra });
/** The cooking oil: never fitted out, so a pan that needs it always has it. */
const oilMin = (grams = 12, min = 5, max = 25): Slot => ({ any: ["olive-oil"], grams, min, max, step: 1 });
const OIL = (grams = 12, max = 25): Slot => fat(["olive-oil"], grams, max);
const CHICKEN = (grams = 180, max = 250): Slot => amt(POULTRY, grams, 100, max);
const THIGHS = (grams = 180, max = 250): Slot => amt(["chicken-thigh", "chicken-breast"], grams, 100, max);
const LCB = (grams = 200): Slot => amt(["chicken-breast", "chicken-thigh"], grams, 150, 250);
const LCT = (grams = 200): Slot => amt(["chicken-thigh", "chicken-breast"], grams, 150, 250);
const BREAST = (grams = 180, max = 250): Slot => amt(["chicken-breast"], grams, 100, max);
const vg = (any: string[], grams: number, max = 250, min = 40): Slot => amt(any, grams, min, max);
const LEMON1: Slot = req(["lemon"], 30);
const garlic = (grams = 6): Slot => opt(["garlic"], grams);

const halfOil = (st: { text: string; minutes?: number }) => ({ ...st, text: st.text.replace("in the half the", "in half the") });

interface Dish {
  key: string;
  title: (n: Name, f: Name) => string;
  summary: string;
  minutes: number;
  meal?: Meal[];
  cuisine: Cuisine;
  sweet?: boolean;
  slots: Slot[];
  steps: (n: Name, f: Name) => Steps;
}

/** The names of the first `k` slots, to read as plain words. */
const ns = (n: Name, k: number) => Array.from({ length: k }, (_, i) => n(i));
const fs = (f: Name, k: number) => Array.from({ length: k }, (_, i) => f(i));
/** "the crushed garlic" or "", for adding to a list. */
const crushed = (g: string) => (g ? `the crushed ${g}` : "");
/** Slice or dice a handful of vegetables and fry them until soft. */
function fryVeg(items: [string, string][], where = "the pan", extra = "", minutes = 6): RecipeStep | false {
  const xs = items.filter(([, nm]) => nm);
  if (!xs.length) return false;
  const cut = prep(...xs);
  return { text: `${cut ? `${cut} ` : ""}Add ${the(xs.map(([, nm]) => nm))}${extra} to ${where} and fry for ${minutes} minutes, stirring now and then, until soft and lightly golden.`, minutes };
}
const out = (text: string, minutes?: number): RecipeStep => (minutes ? { text, minutes } : { text });

const DISHES: Dish[] = [
  // ---------------------------------------------------------------------------
  // Low carb, chicken
  {
    key: "greek-lemon-chicken", title: () => "Greek lemon chicken with courgette, chickpeas and feta", cuisine: "Greek-style", minutes: 25, meal: ["lunch", "dinner"],
    summary: "Oregano and lemon chicken with golden courgette, chickpeas and tomatoes, finished with crumbled feta.",
    slots: [LCB(), vg(["courgette"], 150, 200), vg(["red-onion"], 70, 150, 20), amt(["feta"], 40, 20, 60), LEMON1, OIL(14), vg(["tomatoes"], 120, 200), opt(["spices"], 1), SALT, PEPPER, garlic(), amt(["chickpeas"], 60, 40, 90)],
    steps: (n, f) => {
      const [chk, cou, oni, feta, lem, oil, tom, sp, salt, pep, gar, chp] = ns(n, 12);
      return [
        cookMain(f(0), chk, oil, join([sp && "the spices (dried oregano)", `the juice of half the ${lem}`]), salt, pep),
        out(`Lift the chicken onto a plate. ${prep([f(1), cou], [f(2), oni], [f(6), tom])} Fry ${the([cou, oni, gar && `crushed ${gar}`])} in the same pan for 6 minutes, until soft and golden at the edges.`, 6),
        out(`Add the ${tom} and the drained ${chp} and cook for 3 minutes, until the tomatoes start to burst. Return the chicken, crumble over the ${feta} and take the pan off the heat. Leave for 1 minute so the ${feta} softens.`, 4),
      ];
    },
  },
  {
    key: "pollo-al-ajillo", title: () => "pollo al ajillo with peppers and peas", cuisine: "Spanish-style", minutes: 30, meal: ["lunch", "dinner"],
    summary: "Spanish garlic chicken: golden garlic, smoked paprika and a squeeze of lemon, with soft peppers and peas.",
    slots: [LCT(), req(["garlic"], 12), amt(["peas"], 100, 40, 150), vg(["red-pepper"], 120, 200), oilMin(16), opt(["lemon"], 20), opt(["spices"], 2), SALT, PEPPER, fat(["butter"], 10, 25), vg(["red-onion"], 60, 150, 20)],
    steps: (n, f) => {
      const [chk, gar, peas, pep_, oil, lem, sp, salt, pep, but, oni] = ns(n, 11);
      return [
        out(`Slice the ${gar} thinly and fry it in the ${oil} over a low heat for 1 minute, until just golden, then lift it out with a slotted spoon.`, 1),
        cookMain(f(0), chk, oil && "same oil", sp && "the spices (smoked paprika)", salt, pep),
        out(`${prep([f(3), pep_], [f(10), oni])} Lift the chicken out, then fry ${the([pep_, oni])} in the same pan for 6 minutes, until soft and starting to colour. Add the ${peas} and cook for 2 minutes.`, 8),
        out(`Return the chicken and garlic${but ? `, stir in the ${but}` : ""}${lem ? ` and squeeze over the ${lem}` : ""}. Warm through for 1 minute and serve with the pan juices.`, 1),
      ];
    },
  },
  {
    key: "chicken-cacciatore", title: () => "chicken cacciatore", cuisine: "Italian", minutes: 40, meal: ["dinner"],
    summary: "The hunter's chicken stew: thighs braised with peppers, mushrooms and tomatoes until the sauce is rich and sticky.",
    slots: [LCT(), amt(["chopped-tomatoes"], 200, 80, 300), vg(["red-pepper"], 120, 200), amt(["mushrooms"], 100, 60, 200), vg(["red-onion"], 110, 150, 20), oilMin(14), SALT, PEPPER, opt(["spices"], 1.5), garlic(), amt(["parmesan"], 10, 0, 25, { optional: true, step: 5 }), opt(["stock-cube"], 5), vg(["carrots"], 60, 150)],
    steps: (n, f) => {
      const [chk, tom, pp, mush, oni, oil, salt, pep, sp, gar, par, stock, car] = ns(n, 13);
      return [
        cookMain(f(0), chk, oil, "", salt, pep),
        out(`Lift the chicken out. ${prep([f(3), mush], [f(2), pp], [f(4), oni], [f(12), car])} Fry ${the([mush, pp, oni, car])}${gar ? ` with the crushed ${gar}` : ""} in the same pan for 7 minutes, until golden.`, 7),
        out(`Add the ${tom}${sp ? ", the spices (dried oregano and thyme)" : ""}${stock ? ` and the ${stock} crumbled into 100 ml of water` : " and a splash of water"}, then return the chicken. Cover and simmer for 15 minutes, until the sauce is thick and the chicken has no pink inside.`, 15),
        out(par ? `Grate over the ${par} and serve straight from the pan.` : "Serve straight from the pan."),
      ];
    },
  },
  {
    key: "ham-mozzarella-chicken", title: () => "ham-wrapped mozzarella chicken with roast vegetables", cuisine: "Italian", minutes: 35, meal: ["dinner"],
    summary: "Chicken breast stuffed with melting mozzarella, wrapped in ham and roasted over tomatoes, carrots and green beans.",
    slots: [amt(["chicken-breast"], 200, 150, 250), amt(["ham"], 50, 30, 90), amt(["mozzarella"], 50, 20, 80), vg(["tomatoes"], 150, 250), vg(["green-beans"], 80, 150), OIL(10), SALT, PEPPER, opt(["spices"], 1), vg(["red-onion"], 80, 150, 20), vg(["carrots"], 120, 200)],
    steps: (n, f) => {
      const [chk, ham, moz, tom, gb, oil, salt, pep, sp, oni, car] = ns(n, 11);
      return [
        out(`Heat the oven to 200°C (180°C fan). Slice a pocket into the side of each piece of ${chk}, tuck in the torn ${moz}${sp ? " and the spices (dried oregano)" : ""}, ${season(salt, pep)}, then cover with the ${ham}, pressing it round the edges, and secure with a cocktail stick.`),
        out(`${prep([f(3), tom], [f(4), gb], [f(9), oni], [f(10), car])} Spread ${the([tom, gb, oni, car])} in a roasting tin${oil ? ` and toss with the ${oil}` : ""}. Sit the chicken on top and roast for 25 minutes, until the ${chk} is cooked through with no pink in the middle and the ${ham} is crisp.`, 25),
        out("Rest for 3 minutes, then slice the chicken and serve over the vegetables with the juices from the tin.", 3),
      ];
    },
  },
  {
    key: "chicken-chasseur", title: () => "creamy chicken chasseur", cuisine: "French-style", minutes: 35, meal: ["dinner"],
    summary: "Chicken, mushrooms and tomatoes in a savoury sauce enriched with a spoonful of soft cheese.",
    slots: [LCT(), amt(["mushrooms"], 120, 60, 200), amt(["chopped-tomatoes"], 200, 80, 300), amt(["cream-cheese-light"], 50, 20, 80), vg(["red-onion"], 100, 150, 20), oilMin(14), SALT, PEPPER, amt(["peas"], 100, 40, 150), opt(["spices"], 1), fat(["butter"], 10, 25), garlic()],
    steps: (n, f) => {
      const [chk, mush, tom, soft, oni, oil, salt, pep, veg_, sp, but, gar] = ns(n, 12);
      return [
        cookMain(f(0), chk, oil, "", salt, pep),
        out(`Lift the chicken out. ${prep([f(1), mush], [f(4), oni])} Fry ${the([mush, oni])}${but ? ` in the ${but}` : ""}${gar ? ` with the crushed ${gar}` : ""} for 6 minutes, until golden.`, 6),
        out(`Add the ${tom}${sp ? " and the spices (dried thyme)" : ""}, return the chicken and simmer for 10 minutes, until the sauce has thickened and the chicken has no pink inside.`, 10),
        out(`Stir in the ${veg_}, then the ${soft}, for 3 minutes, until the vegetables are hot and the sauce is creamy.`, 3),
      ];
    },
  },
  {
    key: "french-onion-chicken", title: () => "French onion chicken with peas", cuisine: "French-style", minutes: 35, meal: ["dinner"],
    summary: "Chicken under sweet, deeply browned onions and a blanket of melted cheese, with peas on the side.",
    slots: [amt(["chicken-breast"], 200, 150, 250), amt(["red-onion"], 130, 100, 150), amt(["mozzarella"], 40, 20, 80), amt(["peas"], 100, 40, 150), fat(["butter"], 12, 25), opt(["stock-cube"], 5), SALT, PEPPER, opt(["spices"], 0.5), OIL(8)],
    steps: (n, f) => {
      const [chk, oni, moz, peas, but, stock, salt, pep, sp, oil] = ns(n, 10);
      return [
        out(`Slice the ${oni}. Fry it in ${but ? `the ${but}${oil ? ` and the ${oil}` : ""}` : oil ? `the ${oil}` : "a non-stick pan"} over a medium heat for 12 minutes, stirring, until deep golden${stock ? `, adding the ${stock} crumbled into 100 ml of water for the last 2 minutes` : ""}.`, 12),
        out(`Meanwhile, slice the ${chk} in half through the middle to make thinner steaks${sp ? ", rub with the spices (dried thyme)" : ""} and ${season(salt, pep)}. Fry in a second pan ${oil ? "with a little more of the oil " : ""}over a medium-high heat for 4–5 minutes a side, until golden and cooked through with no pink in the middle.`, 10),
        out(`Pile the onions over the chicken, scatter with the grated ${moz}, cover and leave on a low heat for 2 minutes, until melted.`, 2),
        out(`Meanwhile, cook the ${peas} in a covered pan with a splash of water for 3 minutes${but ? `, then toss with a little of the ${but}` : ""}.`, 3),
      ];
    },
  },
  {
    key: "chicken-ratatouille", title: () => "chicken ratatouille", cuisine: "French-style", minutes: 40, meal: ["dinner"],
    summary: "Chicken thighs cooked down with courgette, pepper and tomato in the style of a Provençal vegetable stew.",
    slots: [LCT(), vg(["courgette"], 150, 200), vg(["red-pepper"], 120, 200), amt(["chopped-tomatoes"], 200, 80, 300), vg(["red-onion"], 110, 150, 20), oilMin(16), SALT, PEPPER, opt(["spices"], 1), garlic(), amt(["feta"], 20, 0, 40, { step: 5 })],
    steps: (n, f) => {
      const [chk, cou, pp, tom, oni, oil, salt, pep, sp, gar, cheese] = ns(n, 11);
      return [
        cookMain(f(0), chk, oil, "", salt, pep),
        out(`Lift the chicken out. ${prep([f(1), cou], [f(2), pp], [f(4), oni])} Fry ${the([cou, pp, oni, gar && `crushed ${gar}`])} in the same pan for 8 minutes, until starting to soften and colour.`, 8),
        out(`Add the ${tom}${sp ? " and the spices (dried thyme and oregano)" : ""}, return the chicken and simmer for 12 minutes, until the vegetables are tender and the chicken has no pink inside.`, 12),
        out(cheese ? `Serve topped with the ${"crumbled"} ${cheese}.` : "Taste, adjust the seasoning and serve."),
      ];
    },
  },
  {
    key: "chermoula-chicken-cauliflower", title: () => "chermoula chicken with roast cauliflower", cuisine: "North African-style", minutes: 40, meal: ["dinner"],
    summary: "Thighs rubbed with a punchy coriander, cumin and lemon paste, roasted on golden cauliflower and finished with cashews.",
    slots: [LCT(), amt(["cauliflower"], 200, 150, 250), oilMin(20, 10, 25), LEMON1, req(["coriander"], 10), req(["spices"], 2), SALT, PEPPER, garlic(), fat(["cashews"], 15, 30, { step: 5 }), vg(["red-onion"], 90, 150, 20), vg(["carrots"], 110, 200)],
    steps: (n, f) => {
      const [chk, cau, oil, lem, cor, sp, salt, pep, gar, cash, oni, car] = ns(n, 12);
      return [
        out(`Heat the oven to 220°C (200°C fan). Chop the ${cor} and mix with ${join([`the juice of the ${lem}`, "the spices (ground cumin and smoked paprika)", gar && crushed(gar), oil && `most of the ${oil}`])}. Rub half over the ${chk}, season with ${join([salt, pep])} and set the rest aside.`),
        out(`${prep([f(1), cau], [f(10), oni])} Cut the ${car} into thin batons. Toss ${the([cau, car, oni])} with ${oil ? `the rest of the ${oil}` : "a splash of water"}, spread in a roasting tin and put the ${chk} on top. Roast for ${f(0) === "chicken-thigh" ? 30 : 25} minutes, until the ${chk} ${/s$/.test(chk) ? "are" : "is"} cooked through with no pink and the vegetables are golden.`, 30),
        out(`Spoon over the reserved chermoula${cash ? ` and scatter with the ${cash}` : ""}.`),
      ];
    },
  },
  // ---------------------------------------------------------------------------
  // Lean dinners with a starch, for a cut or a training day
  {
    key: "chicken-chickpea-tagine", title: (_n, f) => `tagine-style chicken and chickpeas with ${grainWord(f(2))}`, cuisine: "North African-style", minutes: 40, meal: ["dinner"],
    summary: "Chicken thighs simmered with chickpeas, carrot and warm spices in a thick tomato sauce, over fluffy grains.",
    slots: [THIGHS(200, 280), amt(["chickpeas"], 100, 60, 200), { any: ["couscous", "quinoa", "basmati-rice"], ...DRY }, vg(["carrots"], 80, 150), vg(["red-onion"], 60, 120, 20), amt(["chopped-tomatoes"], 150, 80, 250), oilMin(8, 5, 20), req(["spices"], 3), SALT, PEPPER, garlic(), opt(["coriander"], 5), opt(["lemon"], 15), opt(["honey"], 6)],
    steps: (n, f) => {
      const [chk, chp, grain, car, oni, tom, oil, , salt, pep, gar, cor, lem, hon] = ns(n, 14);
      return [
        cookMain(f(0), chk, oil, "the spices (ground cumin, ground cinnamon, turmeric and paprika)", salt, pep),
        out(`Lift the chicken out. ${prep([f(3), car], [f(4), oni])} Fry ${the([car, oni, gar && `crushed ${gar}`])} in the same pan for 5 minutes, until soft.`, 5),
        out(`Add the ${tom}, the drained ${chp}${hon ? `, the ${hon}` : ""} and 100 ml of water, then return the chicken. Cover and simmer for 15 minutes, until the sauce is thick and the chicken has no pink inside.`, 15),
        meanwhile(cookStarch(f(2), grain, salt)),
        out(`Serve the tagine over the ${grain}${cor || lem ? `, with ${join([cor && `chopped ${cor}`, lem && `a squeeze of ${lem}`])}` : ""}.`),
      ];
    },
  },
  {
    key: "kabsa-chicken-rice", title: () => "kabsa-style chicken and rice", cuisine: "Middle Eastern", minutes: 40, meal: ["dinner"],
    summary: "A fragrant one-pot of spiced chicken, carrot and tomato rice, served with cool yoghurt.",
    slots: [THIGHS(200, 280), { any: ["basmati-rice"], ...DRY }, vg(["carrots"], 70, 150), vg(["red-onion"], 60, 120, 20), amt(["chopped-tomatoes"], 100, 80, 200), oilMin(8, 5, 20), req(["spices"], 4), SALT, PEPPER, opt(["stock-cube"], 5), garlic(), fat(["greek-yogurt-0"], 50, 150), opt(["coriander"], 5)],
    steps: (n, f) => {
      const [chk, rice, car, oni, tom, oil, , salt, pep, stock, gar, yog, cor] = ns(n, 13);
      return [
        cookMain(f(0), chk, oil, "the spices (ground cumin, ground cinnamon, paprika and turmeric)", salt, pep),
        out(`Lift the chicken out. ${prep([f(2), car], [f(3), oni])} Fry ${the([car, oni, gar && `crushed ${gar}`])} in the same pan for 4 minutes, until starting to soften.`, 4),
        out(`Rinse the ${rice} and stir it into the pan with the ${tom}${stock ? `, the crumbled ${stock}` : ""} and twice the volume of the ${rice} in water. Return the chicken, cover and simmer for 12 minutes, until the ${rice} is tender and the water has gone. Leave covered off the heat for 5 minutes.`, 17),
        out(`Fluff up the ${rice} and serve${yog ? ` with spoonfuls of the ${yog}` : ""}${cor ? `${yog ? " and" : ", scattered with"} the chopped ${cor}` : ""}.`),
      ];
    },
  },
  {
    key: "arroz-de-frango", title: () => "arroz de frango with peas", cuisine: "Portuguese-style", minutes: 40, meal: ["dinner"],
    summary: "Portuguese-style chicken and tomato rice: smoky paprika, sweet peas and a squeeze of lemon at the end.",
    slots: [THIGHS(200, 280), { any: ["basmati-rice"], ...DRY }, amt(["chopped-tomatoes"], 120, 80, 250), vg(["red-onion"], 70, 120, 20), amt(["peas"], 60, 40, 150), oilMin(10, 5, 20), req(["spices"], 3), SALT, PEPPER, opt(["stock-cube"], 5), garlic(), opt(["lemon"], 15)],
    steps: (n, f) => {
      const [chk, rice, tom, oni, peas, oil, , salt, pep, stock, gar, lem] = ns(n, 12);
      return [
        cookMain(f(0), chk, oil, "the spices (smoked paprika)", salt, pep),
        out(`Lift the chicken out. ${prep([f(3), oni])} Fry the ${oni}${gar ? ` and the crushed ${gar}` : ""} in the same pan for 5 minutes, until soft and golden.`, 5),
        out(`Rinse the ${rice} and stir it in with the ${tom}${stock ? `, the crumbled ${stock}` : ""} and twice the volume of the ${rice} in water. Return the chicken, cover and simmer for 12 minutes, adding the ${peas} for the last 3 minutes, until the ${rice} is tender.`, 12),
        out(`Leave covered off the heat for 5 minutes, then fluff up with a fork${lem ? ` and squeeze over the ${lem}` : ""}.`, 5),
      ];
    },
  },
  {
    key: "brown-stew-chicken", title: (_n, f) => `brown stew chicken with ${grainWord(f(1))}`, cuisine: "Caribbean-style", minutes: 40, meal: ["dinner"],
    summary: "Chicken browned in soy and thyme, then stewed with carrot and tomato until the gravy is dark and glossy.",
    slots: [THIGHS(200, 280), { any: ["basmati-rice"], ...DRY }, vg(["carrots"], 100, 200), vg(["red-onion"], 60, 120, 20), vg(["tomatoes"], 100, 200), req(["soy-sauce"], 14), oilMin(8, 5, 20), req(["spices"], 2), PEPPER, garlic(), opt(["ginger"], 5), opt(["honey"], 6), SALT],
    steps: (n, f) => {
      const [chk, rice, car, oni, tom, soy, oil, , pep, gar, gin, hon, salt] = ns(n, 13);
      return [
        cookMain(f(0), chk, oil, join([`the ${soy}`, "the spices (dried thyme and allspice)", gin && `the grated ${gin}`, gar && crushed(gar)]), salt, pep),
        out(`Lift the chicken out. ${prep([f(2), car], [f(3), oni], [f(4), tom])} Fry ${the([car, oni, tom])} in the same pan for 5 minutes, until softened.`, 5),
        out(`Return the chicken with 200 ml of water${hon ? ` and the ${hon}` : ""}. Cover and simmer for 15 minutes, until the gravy is dark and glossy and the chicken has no pink inside.`, 15),
        meanwhile(cookStarch(f(1), rice, salt)),
        out(`Spoon the chicken and gravy over the ${rice}.`),
      ];
    },
  },
  {
    key: "poached-chicken-rice", title: () => "poached chicken rice with ginger and cucumber", cuisine: "East Asian-style", minutes: 35, meal: ["lunch", "dinner"],
    summary: "Gently poached chicken over rice cooked in its own stock, with a sharp ginger and spring onion dressing.",
    slots: [amt(["chicken-breast", "chicken-thigh"], 200, 100, 280), { any: ["basmati-rice"], ...DRY }, req(["ginger"], 8), req(["spring-onions"], 20), vg(["cucumber"], 80, 150), req(["soy-sauce"], 12), req(["stock-cube"], 5), OIL(6, 15), garlic(4), amt(["eggs"], 50, 50, 100, { optional: true, step: 50 })],
    steps: (n, f) => {
      const [chk, rice, gin, spr, cuc, soy, stock, oil, gar, egg] = ns(n, 10);
      const thigh = f(0) === "chicken-thigh";
      return [
        out(`Slice half the ${gin}. Put the ${chk}, the sliced ${gin}, the white parts of the ${spr} and the ${stock} in a pan and cover with water. Bring to the boil, then simmer gently for ${thigh ? 15 : 10} minutes, cover and leave off the heat for ${thigh ? 5 : 10} minutes, until the ${chk} ${thigh ? "are" : "is"} cooked through with no pink in the middle.`, 20),
        meanwhile(out(`Rinse the ${rice}, then simmer it in twice its volume of the hot stock from the chicken pan, covered, for 12 minutes. Leave it covered off the heat until needed.`, 12)),
        egg ? meanwhile(out(`Boil the ${egg} for 7 minutes, until the yolks are jammy, then cool under cold water and peel.`, 7)) : false,
        out(`Grate the rest of the ${gin} and slice the green parts of the ${spr}. Mix with the ${soy}${gar ? `, the crushed ${gar}` : ""}${oil ? ` and the ${oil}` : ""}. Slice the ${cuc}.`),
        out(`Slice the ${chk}, serve it over the ${rice} with the ${cuc}${egg ? " and the halved eggs" : ""}, and spoon over the dressing.`),
      ];
    },
  },
  {
    key: "chicken-stroganoff", title: (_n, f) => `chicken and mushroom stroganoff with ${grainWord(f(4))}`, cuisine: "British", minutes: 30, meal: ["dinner"],
    summary: "Strips of chicken and golden mushrooms in a smoky paprika sauce made creamy with Greek yoghurt.",
    slots: [BREAST(200, 280), amt(["mushrooms"], 150, 80, 250), vg(["red-onion"], 70, 120, 20), amt(["greek-yogurt-0"], 100, 40, 200), { any: ["basmati-rice"], ...DRY }, oilMin(12, 5, 20), req(["spices"], 2), SALT, PEPPER, garlic(), opt(["lemon"], 10)],
    steps: (n, f) => {
      const [chk, mush, oni, yog, rice, oil, , salt, pep, gar, lem] = ns(n, 11);
      return [
        cookStarch(f(4), rice, salt),
        meanwhile(cookMain(f(0), chk, oil, "the spices (smoked paprika)", salt, pep)),
        out(`Lift the chicken out. ${prep([f(1), mush], [f(2), oni])} Fry ${the([mush, oni, gar && `crushed ${gar}`])} in the same pan for 6 minutes, until golden and the liquid has cooked off.`, 6),
        out(`Take the pan off the heat and stir in the ${yog}${lem ? ` and the ${lem} juice` : ""}, then return the chicken. Warm gently for 1 minute without letting it boil and serve over the ${rice}.`, 1),
      ];
    },
  },
  {
    key: "hunters-chicken", title: () => "hunter's chicken with potato wedges", cuisine: "British", minutes: 40, meal: ["dinner"],
    summary: "The pub favourite: chicken under a smoky tomato sauce, ham and melted cheddar, with crisp wedges.",
    slots: [BREAST(180), amt(["potatoes"], 250, 150, 350), amt(["ham"], 40, 30, 90), amt(["cheddar"], 30, 10, 60), amt(["chopped-tomatoes"], 100, 80, 200), oilMin(10, 5, 20), SALT, PEPPER, opt(["honey"], 6), req(["spices"], 2), amt(["green-beans"], 80, 40, 150, { optional: true })],
    steps: (n, f) => {
      const [chk, pot, ham, ched, tom, oil, salt, pep, hon, , gb] = ns(n, 11);
      return [
        out(`Heat the oven to 220°C (200°C fan). Cut the ${pot} into wedges, toss with the ${oil} and ${season(salt, pep)}, and spread on a baking tray. Roast the ${pot} for 35 minutes in total, turning halfway.`, 15),
        meanwhile(out(`Slice the ${chk} in half through the middle to make 2 thin steaks and rub with the spices (smoked paprika). Fry in a hot non-stick pan for 2 minutes a side, until golden.`, 4)),
        out(`Put the ${chk} in a baking dish. Mix the ${tom}${hon ? ` with the ${hon}` : ""} and spoon over, then lay on the ${ham} and scatter with the grated ${ched}. Bake alongside the ${pot} for 20 minutes, until the cheese is bubbling and the ${chk} is cooked through with no pink in the middle.`, 20),
        gb ? meanwhile(out(`Trim the ${gb} and steam in a covered pan with a splash of water for 4 minutes, until just tender.`, 4)) : false,
        out(`Serve the ${chk} with the wedges${gb ? ` and the ${gb}` : ""}.`),
      ];
    },
  },
  {
    key: "fattoush-chicken-salad", title: () => "fattoush-style chicken salad", cuisine: "Middle Eastern", minutes: 20, meal: ["lunch", "dinner"],
    summary: "Spiced chicken over a crunchy salad of tomato, cucumber and toasted pitta, dressed with lemon and mint.",
    slots: [BREAST(200, 280), amt(["pitta"], 60, 60, 120, { step: 60 }), vg(["tomatoes"], 150), vg(["cucumber"], 100, 150), vg(["lettuce"], 60, 150, 30), OIL(14, 25), req(["lemon"], 25), req(["spices"], 3), SALT, PEPPER, vg(["red-onion"], 30, 80, 20), fat(["greek-yogurt-0"], 40, 100)],
    steps: (n, f) => {
      const [chk, pit, tom, cuc, let_, oil, lem, , salt, pep, oni, yog] = ns(n, 12);
      return [
        halfOil(cookMain(f(0), chk, oil && "half the oil", "the spices (ground cumin and paprika)", salt, pep)),
        meanwhile(out(`Warm the ${pit} in a dry frying pan for 2 minutes a side, until crisp, then tear into pieces.`, 2)),
        out(`${rawPrep([f(2), tom], [f(3), cuc], [f(4), let_], [f(10), oni])} Toss in a big bowl with the ${pit}.`),
        out(`Whisk ${the([oil && `${oil === "oil" ? "rest of the oil" : oil}`, `${lem} juice`, "spices (dried mint)"])} and ${season(salt, pep)}. Toss through the salad, top with the chicken${yog ? ` and spoon on the ${yog}` : ""}.`),
      ];
    },
  },
  {
    key: "chicken-noodle-soup", title: () => "chicken noodle soup", cuisine: "American-style", minutes: 30, meal: ["lunch", "dinner"],
    summary: "The comfort bowl: tender chicken, carrot and noodles in a savoury broth, with peas for sweetness.",
    slots: [BREAST(160, 250), amt(["egg-noodles"], 60, 40, 100), vg(["carrots"], 100, 200), vg(["red-onion"], 60, 120, 20), req(["stock-cube"], 5), OIL(5, 15), SALT, PEPPER, amt(["peas"], 60, 40, 150, { optional: true }), opt(["spices"], 1), garlic()],
    steps: (n, f) => {
      const [chk, noo, car, oni, stock, oil, salt, pep, peas, sp, gar] = ns(n, 11);
      return [
        out(`${prep([f(2), car], [f(3), oni])} Soften ${the([oni, car, gar && `crushed ${gar}`])} ${inFat(oil)} in a deep pan for 5 minutes.`, 5),
        out(`Add the ${stock} crumbled into 600 ml of boiling water${sp ? " with the spices (dried thyme)" : ""}, then the whole ${chk}. Simmer for 14 minutes, until the ${chk} is cooked through with no pink in the middle.`, 14),
        out(`Lift out the ${chk} and shred it with two forks. Add the ${noo}${peas ? ` and the ${peas}` : ""} to the broth and simmer for 4 minutes, until the ${noo} are tender.`, 4),
        out(`Return the shredded ${chk}, ${season(salt, pep)} and serve in deep bowls.`),
      ];
    },
  },
  {
    key: "chicken-sweetcorn-soup", title: () => "chicken and sweetcorn soup with rice", cuisine: "East Asian-style", minutes: 30, meal: ["lunch", "dinner"],
    summary: "A silky takeaway-style soup: chicken, sweetcorn, ginger and ribbons of egg stirred through rice.",
    slots: [amt(["chicken-breast", "chicken-thigh"], 150, 100, 250), amt(["sweetcorn"], 100, 30, 150), amt(["eggs"], 50, 50, 100, { step: 50 }), req(["spring-onions"], 20), req(["ginger"], 6), req(["stock-cube"], 5), req(["soy-sauce"], 12), { any: ["basmati-rice"], ...DRY }, PEPPER, OIL(5, 12)],
    steps: (n, f) => {
      const [chk, corn, egg, spr, gin, stock, soy, rice, pep, oil] = ns(n, 10);
      return [
        out(`Grate the ${gin}. Bring 600 ml of water to the boil with ${join([`the ${stock}`, oil && `the ${oil}`, `the ${gin}`])}, add the rinsed ${rice} and simmer for 12 minutes.`, 12),
        out(`Cut the ${chk} into small pieces. Add it to the pan with the ${corn} and simmer for 6 minutes, until the ${chk} is cooked through with no pink.`, 6),
        out(`Beat the ${egg}. Stir the ${soy} into the soup, then pour in the ${egg} in a thin stream, stirring gently, for 1 minute, until set in ribbons.`, 1),
        out(`Slice the ${spr}, scatter over${pep ? ` with a grind of ${pep}` : ""} and serve.`),
      ];
    },
  },
  {
    key: "avgolemono", title: () => "avgolemono chicken soup", cuisine: "Greek-style", minutes: 35, meal: ["lunch", "dinner"],
    summary: "The Greek egg and lemon chicken soup: rice and shredded chicken in a silky, tangy broth.",
    slots: [BREAST(150, 250), { any: ["basmati-rice"], grams: 50, min: 40, max: 100 }, amt(["eggs"], 100, 50, 150, { step: 50 }), req(["lemon"], 40), req(["stock-cube"], 5), vg(["red-onion"], 40, 100, 20), SALT, PEPPER, OIL(6, 15)],
    steps: (n, f) => {
      const [chk, rice, egg, lem, stock, oni, salt, pep, oil] = ns(n, 9);
      return [
        out(`Slice the ${oni}. Soften it ${inFat(oil)} in a deep pan for 4 minutes, then add 700 ml of boiling water with the ${stock} crumbled in and the whole ${chk}. Simmer for 12 minutes, until the ${chk} is cooked through with no pink in the middle.`, 16),
        out(`Lift out the ${chk} and shred it. Rinse the ${rice} and simmer it in the broth for 12 minutes, until tender.`, 12),
        out(`Whisk the ${egg} with the ${lem} juice. Ladle in a cup of hot broth a little at a time, whisking, then pour it back into the pan off the heat with the shredded ${chk}. Warm gently for 2 minutes, without letting it boil, until the soup turns creamy and the egg is set into the broth.`, 3),
        out(`${cap(season(salt, pep))} and serve with extra black pepper.`.replace(" with extra black pepper", pep ? ` with extra ${pep}` : "")),
      ];
    },
  },
  {
    key: "chicken-chilindron", title: () => "chicken chilindrón with potatoes", cuisine: "Spanish-style", minutes: 45, meal: ["dinner"],
    summary: "Spanish chicken stewed with sweet peppers, tomato and ham until the sauce is rich, with potatoes to soak it up.",
    slots: [THIGHS(200, 280), vg(["red-pepper"], 160, 250, 80), amt(["chopped-tomatoes"], 150, 80, 250), vg(["red-onion"], 70, 120, 20), amt(["ham"], 40, 30, 80), oilMin(10, 5, 20), req(["spices"], 2), SALT, PEPPER, amt(["potatoes"], 200, 100, 350), garlic()],
    steps: (n, f) => {
      const [chk, pp, tom, oni, ham, oil, , salt, pep, pot, gar] = ns(n, 11);
      return [
        cookMain(f(0), chk, oil, "the spices (smoked paprika)", salt, pep),
        out(`Lift the chicken out. ${prep([f(1), pp], [f(3), oni])} Cut the ${ham} into strips. Fry ${the([pp, oni, ham, gar && `crushed ${gar}`])} in the same pan for 6 minutes, until soft.`, 6),
        out(`Add the ${tom}, the ${pot}, cut into 2 cm cubes, and 100 ml of water. Return the chicken, cover and simmer for 18 minutes, until the ${pot} are tender and the chicken has no pink inside.`, 18),
        out("Stir, taste and serve from the pan."),
      ];
    },
  },
  // ---------------------------------------------------------------------------
  // More low-carb chicken plates
  {
    key: "jerk-chicken-pineapple", title: () => "jerk chicken with pineapple salsa and avocado", cuisine: "Caribbean-style", minutes: 25, meal: ["lunch", "dinner"],
    summary: "Fiery thyme and allspice chicken over crisp lettuce with cooling pineapple salsa and creamy avocado.",
    slots: [LCT(), amt(["pineapple"], 70, 40, 130), amt(["avocado"], 80, 40, 150), req(["lime"], 15), opt(["coriander"], 5), vg(["red-onion"], 60, 100, 20), amt(["lettuce"], 60, 30, 150), oilMin(12), req(["spices"], 3), SALT, PEPPER, garlic(), opt(["soy-sauce"], 8)],
    steps: (n, f) => {
      const [chk, pine, avo, lime, cor, oni, let_, oil, , salt, pep, gar, soy] = ns(n, 13);
      return [
        cookMain(f(0), chk, oil, join(["the spices (dried thyme, allspice, paprika and a pinch of cayenne)", soy && `the ${soy}`, gar && crushed(gar)]), salt, pep),
        out(`Finely chop the ${pine}${oni ? `, the ${oni}` : ""}${cor ? ` and the ${cor}` : ""} and stir through the juice of half the ${lime}.`),
        out(`Shred the ${let_} onto a plate and top with the hot chicken. Slice the ${avo} over the top, spoon on the salsa and squeeze over the rest of the ${lime}.`),
      ];
    },
  },
  {
    key: "buffalo-chicken-cups", title: () => "buffalo-style chicken lettuce cups with feta dip", cuisine: "American-style", minutes: 25, meal: ["lunch", "dinner"],
    summary: "Chicken tossed in buttery cayenne and paprika sauce, piled into crisp lettuce with a cooling feta and yoghurt dip.",
    slots: [LCB(), amt(["lettuce"], 80, 40, 150), amt(["butter"], 18, 10, 25), amt(["feta"], 30, 20, 60), amt(["greek-yogurt-0"], 100, 40, 200), vg(["carrots"], 100, 200), vg(["cucumber"], 80, 150), req(["spices"], 2), SALT, PEPPER, vg(["red-onion"], 50, 100, 20), OIL(8, 20), opt(["lemon"], 10)],
    steps: (n, f) => {
      const [chk, let_, but, feta, yog, car, cuc, , salt, pep, oni, oil, lem] = ns(n, 13);
      return [
        cookMain(f(0), chk, oil, "the spices (paprika and a pinch of cayenne)", salt, pep),
        out(`Add the ${but} to the pan and toss the ${chk} in it for 1 minute, until glossy and coated.`, 1),
        out(`Mash the ${feta} into the ${yog}${lem ? ` with a squeeze of the ${lem}` : ""} until nearly smooth.`),
        out(`${rawPrep([f(5), car], [f(6), cuc], [f(10), oni])} Fill the ${let_} leaves with the chicken, serve with the vegetables and dip.`),
      ];
    },
  },
  {
    key: "chicken-parmigiana", title: () => "chicken parmigiana with courgette", cuisine: "Italian", minutes: 35, meal: ["dinner"],
    summary: "A lighter parmigiana with no crumb: golden chicken under rich tomato sauce and bubbling mozzarella and parmesan.",
    slots: [amt(["chicken-breast"], 200, 150, 250), amt(["chopped-tomatoes"], 200, 80, 300), amt(["mozzarella"], 60, 20, 80), amt(["parmesan"], 15, 5, 25, { step: 5 }), vg(["courgette"], 150, 250), oilMin(12), SALT, PEPPER, opt(["spices"], 1.5), garlic(), vg(["red-onion"], 80, 150, 20)],
    steps: (n, f) => {
      const [chk, tom, moz, par, cou, oil, salt, pep, sp, gar, oni] = ns(n, 11);
      return [
        out(`${prep([f(10), oni])} Soften the ${oni}${gar ? ` and the crushed ${gar}` : ""} in a small pan for 3 minutes, then add the ${tom}${sp ? " and the spices (dried oregano)" : ""}. Simmer for 10 minutes, until thick.`, 13),
        meanwhile(out(`Slice the ${chk} in half through the middle to make thin steaks and ${season(salt, pep)}. Fry in the ${oil} over a medium-high heat for 4–5 minutes a side, until golden and cooked through with no pink in the middle.`, 10)),
        out(`Heat the grill to high. Spoon the sauce over the ${chk}, top with the torn ${moz} and the grated ${par}, and grill for 4 minutes, until bubbling and golden.`, 4),
        out(`Meanwhile, slice the ${cou} into ribbons with a peeler and cook in a covered pan with a splash of water for 3 minutes. Serve beside the chicken.`, 3),
      ];
    },
  },
  {
    key: "cobb-salad", title: () => "chicken cobb salad with egg and avocado", cuisine: "American-style", minutes: 30, meal: ["lunch", "dinner"],
    summary: "A loaded main-meal salad: chicken, hard-boiled egg, avocado, crisp ham and feta over crunchy lettuce.",
    slots: [LCB(), amt(["eggs"], 100, 50, 150, { step: 50 }), amt(["avocado"], 80, 40, 150), vg(["tomatoes"], 120, 250), amt(["lettuce"], 100, 60, 150), amt(["ham"], 40, 30, 80), amt(["feta"], 30, 20, 60), OIL(12, 25), opt(["lemon"], 15), SALT, PEPPER, vg(["red-onion"], 40, 80, 20), amt(["sweetcorn"], 50, 30, 100, { optional: true })],
    steps: (n, f) => {
      const [chk, egg, avo, tom, let_, ham, feta, oil, lem, salt, pep, oni, corn] = ns(n, 13);
      return [
        halfOil(cookMain(f(0), chk, oil && "half the oil", "", salt, pep)),
        meanwhile(out(`Boil the ${egg} for 9 minutes, until hard-boiled, then cool under cold water, peel and quarter.`, 9)),
        out(`Fry the ${ham}, cut into strips, in a dry pan for 3 minutes, until crisp.`, 3),
        out(`${rawPrep([f(3), tom], [f(4), let_], [f(11), oni], [f(2), avo])} Toss the ${let_}${corn ? `, ${corn}` : ""} and ${oni} with ${oil ? `the rest of the ${oil}` : "a splash of water"}${lem ? ` and the ${lem} juice` : ""}, then arrange in rows with the sliced chicken, ${egg}, ${ham}, ${tom} and ${avo}. Crumble over the ${feta}.`),
      ];
    },
  },
  {
    key: "feta-baked-chicken", title: () => "feta and tomato baked chicken", cuisine: "Greek-style", minutes: 40, meal: ["dinner"],
    summary: "Chicken roasted on a bed of tomatoes, pepper and onion with oregano, finished with melting feta.",
    slots: [LCT(), vg(["tomatoes"], 200, 250, 100), amt(["feta"], 50, 20, 60), vg(["red-onion"], 100, 150, 20), oilMin(15), req(["spices"], 1.5), SALT, PEPPER, garlic(), vg(["red-pepper"], 100, 200), opt(["lemon"], 15)],
    steps: (n, f) => {
      const [chk, tom, feta, oni, oil, , salt, pep, gar, pp, lem] = ns(n, 11);
      const m = f(0) === "chicken-thigh" ? 28 : 24;
      return [
        out(`Heat the oven to 200°C (180°C fan). ${prep([f(1), tom], [f(3), oni], [f(9), pp])} Spread ${the([tom, oni, pp, gar && `crushed ${gar}`])} in a roasting tin, toss with the ${oil} and the spices (dried oregano), and ${season(salt, pep)}.`),
        out(`Nestle the ${chk} among the vegetables and ${season(salt, pep)}. Roast for ${m} minutes, until the ${chk} ${/s$/.test(chk) ? "are" : "is"} cooked through with no pink and the tomatoes have burst.`, m),
        out(`Crumble over the ${feta} and roast for 5 minutes more, until soft and golden at the edges${lem ? `, then squeeze over the ${lem}` : ""}.`, 5),
      ];
    },
  },
  {
    key: "larb-chicken-cups", title: () => "larb-style chicken lettuce cups", cuisine: "Thai-style", minutes: 25, meal: ["lunch", "dinner"],
    summary: "Finely chopped chicken, hot and sharp with lime, soy, chilli and herbs, spooned into crisp lettuce with toasted cashews.",
    slots: [LCB(), amt(["lettuce"], 80, 40, 150), req(["lime"], 20), req(["spring-onions"], 20), req(["coriander"], 8), req(["soy-sauce"], 15), amt(["cashews"], 20, 10, 30, { step: 5 }), OIL(12, 25), req(["spices"], 1), vg(["cucumber"], 80, 150), vg(["red-onion"], 60, 120, 20), garlic(), vg(["carrots"], 100, 200), SALT],
    steps: (n, f) => {
      const [chk, let_, lime, spr, cor, soy, cash, oil, , cuc, oni, gar, car, salt] = ns(n, 14);
      return [
        out(`Warm the ${cash} in a dry pan for 2 minutes, until golden, then tip out and roughly chop.`, 2),
        out(`Chop the ${chk} into very small pieces. Fry ${inFat(oil)} over a high heat for 5–6 minutes, stirring, until golden and cooked through with no pink.`, 6),
        out(`${prep([f(10), oni])} Add the ${oni}${gar ? `, the crushed ${gar}` : ""} and the spices (chilli flakes) and fry for 1 minute. Take off the heat and stir in the ${soy}, the juice of the ${lime}, the sliced ${spr}, the chopped ${cor} and a pinch of ${salt}.`, 1),
        out(`${rawPrep([f(9), cuc], [f(12), car])} Spoon the chicken into the ${let_} leaves, scatter with the ${cash} and serve with the ${cuc} and ${car}.`),
      ];
    },
  },
  {
    key: "coronation-chicken-sandwich", title: () => "coronation chicken sandwich", cuisine: "British", minutes: 30, meal: ["lunch"],
    summary: "Poached chicken in a mild curried yoghurt dressing with mango chutney and lemon, piled between slices of bread.",
    slots: [amt(["chicken-breast"], 170, 100, 250), { any: ["wholemeal-bread", "white-bread"], grams: 80, min: 80, max: 120, step: 40 }, amt(["greek-yogurt-0"], 80, 40, 150), req(["mango-chutney"], 15), req(["spices"], 1.5), SALT, PEPPER, opt(["lettuce"], 30), opt(["lemon"], 10), opt(["cucumber"], 50)],
    steps: (n, f) => {
      const [chk, bread, yog, chut, , salt, pep, let_, lem, cuc] = ns(n, 10);
      return [
        out(`Put the ${chk} in a pan of ${salt ? "salted " : ""}water, bring to a simmer and cook gently for 12 minutes, until cooked through with no pink in the middle. Drain and leave to cool for 5 minutes.`, 17),
        meanwhile(out(`Mix the ${yog}, the ${chut}${lem ? `, the ${lem} juice` : ""} and the spices (curry powder), and ${season(salt, pep)}.`)),
        out(`Shred the ${chk} and fold it through the dressing.${f(1) ? "" : ""}`),
        out(`Fill ${the([bread])}, sliced, with the chicken${let_ ? `, the shredded ${let_}` : ""}${cuc ? ` and the sliced ${cuc}` : ""}, and press together.`),
      ];
    },
  },
  {
    key: "chicken-bruschetta", title: () => "chicken bruschetta", cuisine: "Italian", minutes: 25, meal: ["lunch", "dinner"],
    summary: "Golden chicken on garlicky toast, piled with juicy tomatoes, shaved parmesan and a drizzle of oil.",
    slots: [BREAST(180, 250), { any: ["wholemeal-bread", "white-bread"], grams: 80, min: 40, max: 120, step: 40 }, vg(["tomatoes"], 150, 250), amt(["parmesan"], 10, 5, 25, { step: 5 }), oilMin(14), req(["garlic"], 6), SALT, PEPPER, opt(["spices"], 1), vg(["red-onion"], 30, 80, 20)],
    steps: (n, f) => {
      const [chk, bread, tom, par, oil, gar, salt, pep, sp, oni] = ns(n, 10);
      return [
        out(`Slice the ${chk} in half through the middle to make thin steaks and ${season(salt, pep)}. Fry in half the ${oil} over a medium-high heat for 4–5 minutes a side, until golden and cooked through with no pink in the middle.`, 10),
        meanwhile(cookStarch(f(1), bread)),
        out(`Dice the ${tom}${oni ? ` and the ${oni}` : ""} and stir through the crushed ${gar}${sp ? ", the spices (dried oregano)" : ""}, the rest of the ${oil} and a pinch of ${salt}.`),
        out(`Pile the tomatoes on the ${bread}, top with the sliced ${chk} and shave over the ${par}.`),
      ];
    },
  },
  {
    key: "chicken-dopiaza", title: (_n, f) => `chicken dopiaza with ${grainWord(f(1))}`, cuisine: "Indian-style", minutes: 40, meal: ["dinner"],
    summary: "Chicken in a thick, sweet onion sauce, with onions cooked two ways: soft and golden, then a few crunchy chunks at the end.",
    slots: [THIGHS(200, 280), { any: ["basmati-rice"], ...DRY }, amt(["red-onion"], 130, 100, 150), amt(["chopped-tomatoes"], 100, 80, 250), amt(["greek-yogurt-0"], 50, 30, 120), oilMin(10, 5, 20), req(["spices"], 4), SALT, PEPPER, garlic(), opt(["ginger"], 5), opt(["coriander"], 5)],
    steps: (n, f) => {
      const [chk, rice, oni, tom, yog, oil, , salt, pep, gar, gin, cor] = ns(n, 12);
      const m = f(0) === "chicken-thigh" ? 15 : 12;
      return [
        out(`Slice the ${oni}, keeping a third in chunks. Fry the sliced ${oni} in the ${oil} for 8 minutes, stirring, until deep golden.`, 8),
        out(`Stir in the spices (garam masala, ground cumin, turmeric and paprika)${gar || gin ? ` with ${join([gar && crushed(gar), gin && `the grated ${gin}`])}` : ""} for 1 minute, then add the ${chk}, cut into bite-sized pieces, and fry for 3 minutes. ${cap(season(salt, pep))}.`, 4),
        out(`Add the ${tom} and 100 ml of water, cover and simmer for ${m} minutes, adding the ${oni} chunks for the last 3 minutes, until the ${chk} ${/s$/.test(chk) ? "are" : "is"} cooked through with no pink.`, m),
        meanwhile(cookStarch(f(1), rice, salt)),
        out(`Take off the heat and stir in the ${yog}${cor ? `, then scatter with the chopped ${cor}` : ""}. Serve over the ${rice}.`),
      ];
    },
  },
  {
    key: "chicken-tinga", title: () => "chicken tinga soft tacos", cuisine: "Mexican-style", minutes: 35, meal: ["lunch", "dinner"],
    summary: "Shredded chicken simmered in a smoky tomato and onion sauce, piled into warm tortillas with avocado and lime.",
    slots: [BREAST(180, 250), amt(["tortilla-wraps"], 124, 62, 186, { step: 62 }), amt(["chopped-tomatoes"], 150, 80, 300), vg(["red-onion"], 60, 120, 20), req(["spices"], 3), oilMin(8, 5, 20), SALT, PEPPER, opt(["lime"], 15), opt(["coriander"], 5), garlic(), fat(["avocado"], 60, 120)],
    steps: (n, f) => {
      const [chk, wrap, tom, oni, , oil, salt, pep, lime, cor, gar, avo] = ns(n, 12);
      return [
        out(`${prep([f(3), oni])} Soften the ${oni}${gar ? ` and the crushed ${gar}` : ""} ${inFat(oil)} in a pan for 4 minutes, then stir in the spices (smoked paprika, ground cumin and dried oregano) for 1 minute.`, 5),
        out(`Add the ${tom}, 100 ml of water and the whole ${chk}. Cover and simmer for 15 minutes, until the ${chk} is cooked through with no pink in the middle.`, 15),
        out(`Shred the ${chk} in the pan with two forks, ${season(salt, pep)}${lime ? ` and add a squeeze of the ${lime}` : ""}, then simmer for 3 minutes, until the sauce clings.`, 3),
        meanwhile(warmBread(f(1), wrap)),
        out(`Fill the ${wrap} with the chicken${avo ? `, sliced ${avo}` : ""}${cor ? ` and chopped ${cor}` : ""}.`),
      ];
    },
  },
  {
    key: "chicken-tortilla-soup", title: () => "chicken tortilla soup", cuisine: "Mexican-style", minutes: 35, meal: ["lunch", "dinner"],
    summary: "A smoky tomato soup with shredded chicken, sweetcorn and beans, topped with crisp strips of tortilla.",
    slots: [BREAST(150, 250), amt(["tortilla-wraps"], 62, 62, 124, { step: 62 }), amt(["sweetcorn"], 60, 30, 120), amt(["kidney-beans"], 60, 30, 150), amt(["chopped-tomatoes"], 150, 80, 250), vg(["red-onion"], 50, 100, 20), req(["stock-cube"], 5), req(["spices"], 2), oilMin(8, 5, 15), SALT, PEPPER, opt(["lime"], 15), opt(["coriander"], 5), fat(["avocado"], 50, 100)],
    steps: (n, f) => {
      const [chk, wrap, corn, beans, tom, oni, stock, , oil, salt, pep, lime, cor, avo] = ns(n, 14);
      return [
        out(`Cut the ${wrap} into thin strips and fry in a dry pan for 3 minutes, until crisp. Tip out.`, 3),
        out(`${prep([f(5), oni])} Soften the ${oni} in the ${oil} for 4 minutes, then stir in the spices (ground cumin and smoked paprika) for 1 minute.`, 5),
        out(`Add the ${tom}, the ${stock} crumbled into 500 ml of boiling water and the whole ${chk}. Simmer for 14 minutes, until the ${chk} is cooked through with no pink in the middle.`, 14),
        out(`Lift out the ${chk} and shred it. Return it with the ${corn} and the drained ${beans} and simmer for 4 minutes. ${cap(season(salt, pep))}.`, 4),
        out(`Ladle into bowls and top with the crisp strips${avo ? `, sliced ${avo}` : ""}${cor ? `, chopped ${cor}` : ""}${lime ? ` and a squeeze of the ${lime}` : ""}.`),
      ];
    },
  },
  // ---------------------------------------------------------------------------
  // Eggs: breakfasts, light suppers and one-pan lunches
  {
    key: "pisto-con-huevos", title: () => "pisto con huevos", cuisine: "Spanish-style", minutes: 30, meal: ["breakfast", "lunch", "dinner"],
    summary: "Spanish vegetable stew of courgette, pepper and tomato, with eggs cooked gently in the sauce.",
    slots: [amt(["eggs"], 150, 100, 200, { step: 50 }), vg(["courgette"], 150, 200), vg(["red-pepper"], 120, 200), vg(["red-onion"], 100, 150, 20), amt(["chopped-tomatoes"], 200, 80, 300), oilMin(14), SALT, PEPPER, opt(["spices"], 1.5), garlic(), amt(["ham"], 40, 30, 80, { optional: true })],
    steps: (n, f) => {
      const [egg, cou, pp, oni, tom, oil, salt, pep, sp, gar, ham] = ns(n, 11);
      return [
        out(`${prep([f(1), cou], [f(2), pp], [f(3), oni])}${ham ? ` Cut the ${ham} into strips.` : ""} Fry ${the([oni, pp, cou, ham, gar && `crushed ${gar}`])} in the ${oil} over a medium heat for 8 minutes, until soft.`, 8),
        out(`Add the ${tom}${sp ? " and the spices (smoked paprika)" : ""} and simmer for 8 minutes, until thick. ${cap(season(salt, pep))}.`, 8),
        out(`Make a well in the sauce for each egg and crack in the ${egg}. Cover and cook gently for 4–5 minutes, until the whites are set and the yolks still runny.`, 5),
        out("Serve straight from the pan."),
      ];
    },
  },
  {
    key: "huevos-a-la-flamenca", title: () => "huevos a la flamenca", cuisine: "Spanish-style", minutes: 35, meal: ["breakfast", "lunch", "dinner"],
    summary: "Eggs baked in a paprika tomato sauce with ham, peas and sweet pepper: Spanish comfort in one dish.",
    slots: [amt(["eggs"], 100, 100, 150, { step: 50 }), req(["ham"], 40, { min: 30, max: 80 }), amt(["chopped-tomatoes"], 200, 80, 300), amt(["peas"], 60, 40, 150), { ...vg(["red-pepper"], 80, 200), optional: true }, vg(["red-onion"], 70, 120, 20), oilMin(8), req(["spices"], 1.5), SALT, PEPPER, garlic()],
    steps: (n, f) => {
      const [egg, ham, tom, peas, pp, oni, oil, , salt, pep, gar] = ns(n, 11);
      return [
        out(`Heat the oven to 200°C (180°C fan). ${prep([f(4), pp], [f(5), oni])} Cut the ${ham} into strips and fry ${the([oni, pp, ham, gar && `crushed ${gar}`])} in the ${oil} in an ovenproof frying pan for 6 minutes, until soft.`, 6),
        out(`Add the ${tom}, the ${peas} and the spices (smoked paprika) and simmer for 8 minutes, until thick. ${cap(season(salt, pep))}.`, 8),
        out(`Make a well in the sauce for each egg and crack in the ${egg}. Bake for 8 minutes, until the whites are set and the yolks still runny.`, 8),
      ];
    },
  },
  {
    key: "menemen", title: () => "menemen", cuisine: "Middle Eastern", minutes: 15, meal: ["breakfast", "lunch"],
    summary: "Turkish-style soft eggs scrambled into a sweet pepper and tomato base, scooped up with toast.",
    slots: [amt(["eggs"], 150, 100, 200, { step: 50 }), vg(["tomatoes"], 200, 250), { ...vg(["red-pepper"], 80, 200), optional: true }, vg(["red-onion"], 50, 100, 20), oilMin(10), SALT, PEPPER, opt(["spices"], 0.5), amt(["feta"], 30, 0, 60, { optional: true, step: 5 }), { any: ["wholemeal-bread", "white-bread"], grams: 80, min: 40, max: 120, step: 40, optional: true }],
    steps: (n, f) => {
      const [egg, tom, pp, oni, oil, salt, pep, sp, feta, bread] = ns(n, 10);
      return [
        out(`${prep([f(2), pp], [f(3), oni], [f(1), tom])} Fry ${the([oni, pp])} in the ${oil} over a medium heat for 4 minutes, until soft.`, 4),
        out(`Add the ${tom}${sp ? " and the spices (chilli flakes)" : ""} and cook for 5 minutes, until jammy. ${cap(season(salt, pep))}.`, 5),
        meanwhile(bread ? cookStarch(f(9), bread) : out("Warm a plate for serving.")),
        out(`Pour the beaten ${egg} over the top and stir gently for 2–3 minutes, until just set and still creamy.${feta ? ` Crumble over the ${feta}.` : ""}`, 3),
      ];
    },
  },
  {
    key: "strapatsada", title: () => "strapatsada", cuisine: "Greek-style", minutes: 20, meal: ["breakfast", "lunch"],
    summary: "Greek tomato eggs: scrambled into sweet cooked-down tomatoes with salty feta and a little oregano.",
    slots: [amt(["eggs"], 150, 100, 200, { step: 50 }), vg(["tomatoes"], 250, 250, 100), amt(["feta"], 40, 20, 60, { step: 5 }), vg(["red-onion"], 50, 100, 20), oilMin(10), SALT, PEPPER, opt(["spices"], 0.5), { any: ["wholemeal-bread", "white-bread"], grams: 80, min: 40, max: 120, step: 40, optional: true }],
    steps: (n, f) => {
      const [egg, tom, feta, oni, oil, salt, pep, sp, bread] = ns(n, 9);
      return [
        out(`Grate the ${tom} on the coarse side of a box grater, discarding the skins. Slice the ${oni} and soften in the ${oil} for 4 minutes.`, 4),
        out(`Add the grated ${tom}${sp ? " and the spices (dried oregano)" : ""} and simmer for 8 minutes, until thick and jammy. ${cap(season(salt, pep))}.`, 8),
        meanwhile(bread ? cookStarch(f(8), bread) : out("Warm a plate for serving.")),
        out(`Beat the ${egg} and stir into the pan for 2 minutes, until softly set. Crumble over the ${feta}.`, 2),
      ];
    },
  },
  {
    key: "herb-kuku", title: () => "kuku-style herb and spinach omelette", cuisine: "Middle Eastern", minutes: 25, meal: ["breakfast", "lunch", "dinner"],
    summary: "A thick, green Persian-style omelette packed with spinach, coriander and spring onion, served with cool yoghurt.",
    slots: [amt(["eggs"], 150, 100, 200, { step: 50 }), amt(["spinach"], 80, 30, 150), req(["coriander"], 12), req(["spring-onions"], 30), oilMin(10), SALT, PEPPER, opt(["spices"], 0.5), amt(["greek-yogurt-0"], 80, 0, 200, { optional: true }), opt(["lemon"], 10)],
    steps: (n, f) => {
      const [egg, spin, cor, spr, oil, salt, pep, sp, yog, lem] = ns(n, 10);
      return [
        out(`Wilt the ${spin} in a covered pan with a splash of water for 1 minute, then squeeze dry and chop. Chop the ${cor} and slice the ${spr}.`, 1),
        out(`Beat the ${egg}${sp ? " with the spices (turmeric)" : ""}, then stir in the ${spin}, ${cor} and ${spr} and ${season(salt, pep)}.`),
        out(`Heat the ${oil} in a small non-stick frying pan, pour in the egg mixture and cook, covered, over a low heat for 7 minutes, until the base is golden and the egg is nearly set.`, 7),
        out(`Heat the grill to high and grill for 2 minutes, until the egg on top is set. Serve in wedges${yog ? ` with the ${yog}` : ""}${lem ? ` and a squeeze of ${lem}` : ""}.`, 2),
      ];
    },
  },
  {
    key: "egg-bhurji", title: () => "egg bhurji", cuisine: "Indian-style", minutes: 15, meal: ["breakfast", "lunch"],
    summary: "Spiced Indian scrambled eggs with onion and tomato: ready in 15 minutes, best with hot buttered toast.",
    slots: [amt(["eggs"], 150, 100, 200, { step: 50 }), vg(["red-onion"], 60, 120, 20), vg(["tomatoes"], 100, 200), req(["spices"], 2), oilMin(10), SALT, PEPPER, opt(["coriander"], 5), { any: ["wholemeal-bread", "white-bread"], grams: 80, min: 40, max: 120, step: 40, optional: true }, opt(["ginger"], 4)],
    steps: (n, f) => {
      const [egg, oni, tom, , oil, salt, pep, cor, bread, gin] = ns(n, 10);
      return [
        out(`${prep([f(1), oni], [f(2), tom])} Fry the ${oni}${gin ? ` and the grated ${gin}` : ""} in the ${oil} over a medium heat for 5 minutes, until soft, then stir in the spices (turmeric, ground cumin and chilli powder) for 1 minute.`, 6),
        out(`Add the ${tom} and cook for 3 minutes, until they break down. ${cap(season(salt, pep))}.`, 3),
        meanwhile(bread ? cookStarch(f(8), bread) : out("Warm a plate for serving.")),
        out(`Beat the ${egg}, pour into the pan and stir for 2–3 minutes, until softly set${cor ? `, then scatter with the chopped ${cor}` : ""}.`, 3),
      ];
    },
  },
  {
    key: "chopped-salad-eggs", title: () => "chopped salad with jammy eggs and yoghurt", cuisine: "Middle Eastern", minutes: 20, meal: ["breakfast", "lunch"],
    summary: "Finely diced tomato and cucumber with lemon and oil, jammy eggs and a spoonful of thick yoghurt: fresh, filling and cheap.",
    slots: [amt(["eggs"], 100, 100, 150, { step: 50 }), vg(["tomatoes"], 200, 250), vg(["cucumber"], 120, 150), vg(["red-onion"], 40, 100, 20), req(["lemon"], 20), OIL(12, 25), amt(["greek-yogurt-0"], 100, 40, 200), SALT, PEPPER, opt(["spices"], 0.5), opt(["coriander"], 5), amt(["pitta"], 60, 60, 120, { step: 60, optional: true })],
    steps: (n, f) => {
      const [egg, tom, cuc, oni, lem, oil, yog, salt, pep, sp, cor, pit] = ns(n, 12);
      return [
        out(`Boil the ${egg} for 7 minutes, until the yolks are jammy, then cool under cold water and peel.`, 7),
        meanwhile(out(`Dice the ${tom}, ${cuc} and ${oni} into small, even pieces and tip into a bowl${cor ? `, with the chopped ${cor}` : ""}.`)),
        out(`Dress with ${join([oil && `the ${oil}`, `the ${lem} juice`, sp && "the spices (dried mint)"])} and ${season(salt, pep)}.`),
        pit ? out(`Warm the ${pit} in a dry frying pan for 1 minute a side, until soft and a little puffed.`, 2) : false,
        out(`Spoon the ${yog} on a plate, top with the salad and the halved ${egg}${pit ? ` and serve with the ${pit}` : ""}.`),
      ];
    },
  },
  {
    key: "egg-yoghurt-sandwich", title: () => "egg salad sandwich with yoghurt", cuisine: "British", minutes: 15, meal: ["lunch", "breakfast"],
    summary: "Chunky egg mashed with thick yoghurt instead of mayonnaise, with crisp cucumber between toasted bread.",
    slots: [amt(["eggs"], 100, 100, 150, { step: 50 }), { any: ["wholemeal-bread", "white-bread"], grams: 80, min: 80, max: 120, step: 40 }, amt(["greek-yogurt-0"], 40, 20, 100), { ...vg(["cucumber"], 50, 100), optional: true }, SALT, PEPPER, opt(["lemon"], 8), opt(["spices"], 0.5), vg(["red-onion"], 20, 60, 20), opt(["lettuce"], 30)],
    steps: (n, f) => {
      const [egg, bread, yog, cuc, salt, pep, lem, sp, oni, let_] = ns(n, 10);
      return [
        out(`Boil the ${egg} for 9 minutes, until hard-boiled, then cool under cold water and peel.`, 9),
        meanwhile(cookStarch(f(1), bread)),
        out(`Mash the ${egg} with the ${yog}${lem ? `, the ${lem} juice` : ""}${oni ? `, the finely chopped ${oni}` : ""}${sp ? " and the spices (paprika)" : ""}, and ${season(salt, pep)}.`),
        out(`Spread it over half the ${bread}${cuc || let_ ? `, top with ${join([cuc && `the sliced ${cuc}`, let_ && `the shredded ${let_}`])}` : ""} and close the sandwich.`),
      ];
    },
  },
  {
    key: "cinnamon-eggy-bread", title: (n) => `cinnamon eggy bread with ${n(3) ? "banana and " : ""}yoghurt`, cuisine: "British", minutes: 15, meal: ["breakfast"], sweet: true,
    summary: "Golden, cinnamon-scented eggy bread with warm fruit and cool Greek yoghurt: a breakfast with real protein.",
    slots: [amt(["eggs"], 100, 100, 150, { step: 50 }), { any: ["white-bread", "wholemeal-bread"], grams: 80, min: 80, max: 120, step: 40 }, amt(["milk-semi"], 50, 20, 100), amt(["bananas"], 80, 60, 120, { optional: true }), amt(["greek-yogurt-0"], 100, 40, 200), req(["spices"], 1), fat(["butter"], 8, 15), opt(["honey"], 8), amt(["blueberries"], 40, 30, 100, { optional: true })],
    steps: (n, f) => {
      const [egg, bread, milk, ban, yog, , but, hon, blue] = ns(n, 9);
      return [
        out(`Whisk the ${egg} with the ${milk} and the spices (ground cinnamon) in a shallow dish. Soak the ${bread} in it for 30 seconds on each side.`),
        out(`Fry the ${bread} ${but ? `in the ${but}` : "in a non-stick pan"} over a medium heat for 2 minutes a side, until golden and the egg has set.`, 4),
        ban || blue ? out(`${ban ? `Slice the ${ban} and warm it` : `Warm the ${blue}`} in the pan for 1 minute${ban && blue ? `, adding the ${blue} for the last 30 seconds` : ""}.`, 1) : false,
        out(`Serve the ${bread} with ${join([ban && `the ${ban}`, blue && `the ${blue}`, `the ${yog}`])}${hon ? `, drizzled with the ${hon}` : ""}.`),
      ];
    },
  },
  {
    key: "crustless-quiche", title: () => "crustless ham and cheese quiche with peas", cuisine: "French-style", minutes: 45, meal: ["breakfast", "lunch", "dinner"],
    summary: "A light quiche Lorraine-style bake with no pastry: ham, cheese and vegetables in a creamy set custard.",
    slots: [amt(["eggs"], 150, 100, 200, { step: 50 }), amt(["ham"], 50, 30, 80), amt(["cheddar"], 35, 10, 60), amt(["milk-semi"], 100, 50, 200), amt(["spinach"], 60, 30, 150, { optional: true }), vg(["red-onion"], 70, 120, 20), amt(["peas"], 80, 40, 150), oilMin(6, 5, 15), SALT, PEPPER, opt(["spices"], 0.5)],
    steps: (n, f) => {
      const [egg, ham, ched, milk, spin, oni, peas, oil, salt, pep, sp] = ns(n, 11);
      return [
        out(`Heat the oven to 180°C (160°C fan). ${prep([f(5), oni])} Fry the ${oni} and the ${ham}, cut into strips, in the ${oil} for 4 minutes, until soft, then add ${the([spin, peas])} and stir for 1 minute.`, 5),
        out(`Beat the ${egg} with the ${milk}, most of the grated ${ched}${sp ? " and the spices (dried thyme)" : ""}, and ${season(salt, pep)}.`),
        out(`Tip the vegetables into a small baking dish, pour over the egg mixture and scatter with the rest of the ${ched}. Bake for 25 minutes, until puffed, golden and set in the middle.`, 25),
        out("Leave to stand for 5 minutes before cutting.", 5),
      ];
    },
  },
  // ---------------------------------------------------------------------------
  // Turkey and beef mince
  {
    key: "greek-turkey-burgers", title: () => "Greek turkey and feta burgers with tzatziki", cuisine: "Greek-style", minutes: 30, meal: ["lunch", "dinner"],
    summary: "Juicy turkey patties with feta, spinach and oregano, served in lettuce with cool cucumber yoghurt.",
    slots: [amt(["turkey-mince"], 200, 120, 280), amt(["feta"], 40, 20, 60), amt(["spinach"], 50, 30, 150), amt(["greek-yogurt-0"], 80, 40, 200), vg(["cucumber"], 80, 150), amt(["lettuce"], 60, 30, 150), vg(["tomatoes"], 100, 250), oilMin(8, 5, 20), SALT, PEPPER, req(["spices"], 2), vg(["red-onion"], 60, 150, 20), garlic(), opt(["lemon"], 10)],
    steps: (n, f) => {
      const [turk, feta, spin, yog, cuc, let_, tom, oil, salt, pep, , oni, gar, lem] = ns(n, 14);
      return [
        out(`Wilt the ${spin} in a covered pan with a splash of water for 1 minute, then squeeze dry and chop finely.`, 1),
        out(`Grate the ${oni} and mix with the ${turk}, the crumbled ${feta}, the ${spin}, the spices (dried oregano)${gar ? ` and the crushed ${gar}` : ""}. ${cap(season(salt, pep))} and shape into 2 patties.`),
        out(`Fry the ${turk} patties in the ${oil} over a medium heat for 5–6 minutes a side, until browned and cooked through with no pink in the middle.`, 11),
        meanwhile(out(`Grate the ${cuc}, squeeze out the water and stir into the ${yog}${lem ? ` with a squeeze of the ${lem}` : ""}. Slice the ${tom}.`)),
        out(`Serve the patties in the ${let_} leaves with the sliced ${tom} and the cucumber yoghurt.`),
      ];
    },
  },
  {
    key: "jerk-turkey-cups", title: () => "jerk turkey lettuce cups with pineapple", cuisine: "Caribbean-style", minutes: 25, meal: ["lunch", "dinner"],
    summary: "Spicy jerk-seasoned turkey in crisp lettuce cups with sweet pineapple, avocado and a squeeze of lime.",
    slots: [amt(["turkey-mince"], 200, 150, 280), amt(["lettuce"], 80, 40, 150), amt(["pineapple"], 70, 40, 130), amt(["avocado"], 80, 40, 150), req(["lime"], 15), req(["spring-onions"], 20), oilMin(10, 5, 20), req(["spices"], 3), SALT, PEPPER, vg(["red-onion"], 60, 100, 20), vg(["carrots"], 80, 200), garlic(), opt(["soy-sauce"], 8)],
    steps: (n, f) => {
      const [turk, let_, pine, avo, lime, spr, oil, , salt, pep, oni, car, gar, soy] = ns(n, 14);
      return [
        out(`${prep([f(10), oni])} Fry the ${turk} and the ${oni} in the ${oil} over a high heat for 6–8 minutes, breaking it up with a spoon, until browned with no pink left.`, 8),
        out(`Stir in ${join(["the spices (dried thyme, allspice, paprika and a pinch of cayenne)", gar && crushed(gar), soy && `the ${soy}`])} for 1 minute, then ${season(salt, pep)} and take off the heat. Add the juice of half the ${lime}.`, 1),
        out(`${rawPrep([f(11), car], [f(5), spr], [f(3), avo])} Chop the ${pine}.`),
        out(`Spoon the turkey into the ${let_} leaves and top with the ${pine}, ${car}, ${spr} and ${avo}. Squeeze over the rest of the ${lime}.`),
      ];
    },
  },
  {
    key: "turkey-albondigas", title: (n) => `${n(0).split(" ")[0]} albondigas in tomato sauce with rice`, cuisine: "Spanish-style", minutes: 35, meal: ["dinner"],
    summary: "Spanish-style meatballs spiced with smoked paprika and cumin, simmered in a garlicky tomato sauce, over rice.",
    slots: [amt(["turkey-mince", "beef-mince-5", "beef-mince-10"], 200, 120, 280), { any: ["white-bread", "wholemeal-bread"], grams: 40, min: 40, max: 80, step: 40 }, amt(["milk-semi"], 30, 20, 100), vg(["red-onion"], 60, 120, 20), amt(["chopped-tomatoes"], 200, 80, 300), { any: ["basmati-rice"], ...DRY }, oilMin(8, 5, 20), req(["spices"], 3), SALT, PEPPER, amt(["peas"], 50, 40, 150, { optional: true }), garlic()],
    steps: (n, f) => {
      const [mince, bread, milk, oni, tom, rice, oil, , salt, pep, peas, gar] = ns(n, 12);
      return [
        out(`Tear the ${bread} into small pieces and soak in the ${milk} for 2 minutes. Grate the ${oni}. Mix with the ${mince}${gar ? `, the crushed ${gar}` : ""} and the spices (smoked paprika and ground cumin), ${season(salt, pep)}, and roll into 8 balls.`, 5),
        out(`Fry the meatballs in the ${oil} over a medium-high heat for 5 minutes, turning, until browned all over.`, 5),
        out(`Pour in the ${tom} and 100 ml of water. Cover and simmer for 12 minutes${peas ? `, adding the ${peas} for the last 3 minutes` : ""}, until the sauce is thick and the ${mince} meatballs are cooked through with no pink inside.`, 12),
        meanwhile(cookStarch(f(5), rice, salt)),
        out(`Serve the meatballs and sauce over the ${rice}.`),
      ];
    },
  },
  {
    key: "turkey-kofta", title: (n) => `${n(0).split(" ")[0]} kofta with pitta and yoghurt sauce`, cuisine: "Middle Eastern", minutes: 30, meal: ["lunch", "dinner"],
    summary: "Spiced turkey koftas, charred outside and juicy within, in warm pitta with salad and a lemony yoghurt sauce.",
    slots: [amt(["turkey-mince", "beef-mince-5"], 200, 120, 280), amt(["pitta"], 60, 60, 120, { step: 60 }), amt(["greek-yogurt-0"], 80, 40, 200), vg(["cucumber"], 80, 150), vg(["tomatoes"], 120, 250), vg(["red-onion"], 50, 100, 20), req(["spices"], 3), oilMin(8, 5, 20), SALT, PEPPER, opt(["coriander"], 5), opt(["lemon"], 10), garlic()],
    steps: (n, f) => {
      const [mince, pit, yog, cuc, tom, oni, , oil, salt, pep, cor, lem, gar] = ns(n, 13);
      return [
        out(`Grate the ${oni}${gar ? ` and mix with the crushed ${gar}` : ""}. Mix through the ${mince}${cor ? `, the chopped ${cor}` : ""} and the spices (ground cumin, paprika and ground cinnamon), ${season(salt, pep)}, and shape into 4 short sausages.`),
        out(`Fry the ${mince} koftas in the ${oil} over a medium-high heat for 10 minutes, turning, until browned and cooked through with no pink in the middle.`, 10),
        meanwhile(out(`Stir the ${yog}${lem ? ` with a squeeze of the ${lem}` : ""}. ${rawPrep([f(3), cuc], [f(4), tom])}`)),
        meanwhile(warmBread(f(1), pit)),
        out(`Fill the ${pit} with the koftas, salad and yoghurt sauce.`),
      ];
    },
  },
  {
    key: "turkey-stuffed-peppers", title: () => "Greek-style turkey and rice stuffed peppers", cuisine: "Greek-style", minutes: 45, meal: ["dinner"],
    summary: "Sweet roasted pepper halves packed with turkey, rice, tomato and oregano, with feta melting on top.",
    slots: [amt(["turkey-mince"], 150, 100, 250), { any: ["basmati-rice"], grams: 50, min: 40, max: 100 }, amt(["red-pepper"], 160, 160, 250, { step: 40 }), amt(["chopped-tomatoes"], 100, 80, 250), vg(["red-onion"], 60, 120, 20), amt(["feta"], 30, 0, 60, { step: 5, optional: true }), oilMin(8, 5, 20), req(["spices"], 2), SALT, PEPPER, garlic()],
    steps: (n, f) => {
      const [turk, rice, pp, tom, oni, feta, oil, , salt, pep, gar] = ns(n, 11);
      return [
        out(`Simmer the rinsed ${rice} in plenty of ${salt ? "salted " : ""}water for 10 minutes, until nearly tender, then drain. Heat the oven to 200°C (180°C fan).`, 10),
        meanwhile(out(`Fry the ${turk} and the finely chopped ${oni}${gar ? ` and the crushed ${gar}` : ""} in the ${oil} over a high heat for 8 minutes, breaking it up with a spoon, until browned with no pink left. Stir in the spices (dried oregano and ground cinnamon) and ${season(salt, pep)}.`, 8)),
        out(`Halve the ${pp} lengthways, scoop out the seeds and set them in a baking dish. Mix the ${rice} and ${tom} into the turkey and spoon into the peppers.`),
        out(`Bake for 25 minutes, ${feta ? `scattering over the crumbled ${feta} for the last 5 minutes, ` : ""}until the peppers are soft and the filling is bubbling.`, 25),
      ];
    },
  },
  {
    key: "chilli-con-carne", title: (_n, f) => (f(0) === "turkey-mince" ? "turkey chilli with rice" : "chilli con carne with rice"), cuisine: "American-style", minutes: 40, meal: ["dinner"],
    summary: "A proper weeknight chilli: mince, kidney beans and tomatoes simmered with smoky spices, served over rice.",
    slots: [amt(["beef-mince-5", "turkey-mince", "beef-mince-10"], 170, 100, 280), amt(["kidney-beans"], 100, 60, 200), amt(["chopped-tomatoes"], 200, 80, 300), { any: ["basmati-rice"], ...DRY }, vg(["red-onion"], 70, 120, 20), oilMin(6, 5, 15), req(["spices"], 4), SALT, PEPPER, { ...vg(["red-pepper"], 80, 200), optional: true }, garlic(), amt(["cheddar"], 15, 0, 40, { optional: true, step: 5 })],
    steps: (n, f) => {
      const [mince, beans, tom, rice, oni, oil, , salt, pep, pp, gar, ched] = ns(n, 12);
      return [
        cookStarch(f(3), rice, salt),
        meanwhile(out(`${prep([f(4), oni], [f(9), pp])} Fry the ${oni}${pp ? ` and the ${pp}` : ""} in the ${oil} for 5 minutes, until soft. Add the ${mince}${gar ? ` and the crushed ${gar}` : ""} and fry over a high heat for 6–8 minutes, breaking it up with a spoon, until browned with no pink left.`, 12)),
        out(`Stir in the spices (smoked paprika, ground cumin and chilli powder) for 1 minute, then add the ${tom}, the drained ${beans} and 100 ml of water. Simmer for 15 minutes, until thick. ${cap(season(salt, pep))}.`, 16),
        out(`Spoon over the ${rice}${ched ? ` and scatter with the grated ${ched}` : ""}.`),
      ];
    },
  },
  {
    key: "cottage-pie", title: (_n, f) => (f(0) === "turkey-mince" ? "turkey cottage pie" : "cottage pie"), cuisine: "British", minutes: 40, meal: ["dinner"],
    summary: "Rich mince and vegetable gravy under a golden, buttery mash: the Sunday-night classic, sized for one.",
    slots: [amt(["beef-mince-5", "turkey-mince", "beef-mince-10"], 170, 100, 280), amt(["potatoes"], 250, 150, 400), vg(["carrots"], 100, 200), amt(["peas"], 60, 40, 150), vg(["red-onion"], 60, 120, 20), req(["stock-cube"], 5), oilMin(5, 5, 15), SALT, PEPPER, fat(["butter"], 10, 25), amt(["cheddar"], 15, 0, 40, { optional: true, step: 5 })],
    steps: (n, f) => {
      const [mince, pot, car, peas, oni, stock, oil, salt, pep, but, ched] = ns(n, 11);
      return [
        out(`Peel the ${pot} and cut into 3 cm chunks. Boil the ${pot} in ${salt ? "salted " : ""}water for 15 minutes, until tender, then drain and mash${but ? ` with the ${but}` : ""}.`, 15),
        meanwhile(out(`${prep([f(2), car], [f(4), oni])} Fry the ${mince}, ${oni} and ${car} in the ${oil} over a high heat for 8 minutes, breaking up the ${mince}, until browned with no pink left. Add the ${stock} crumbled into 200 ml of boiling water and the ${peas} and simmer for 8 minutes, until thick. ${cap(season(salt, pep))}.`, 16)),
        out(`Heat the oven to 200°C (180°C fan). Tip the mince into a baking dish, cover with the mash and rough it up with a fork${ched ? `, then scatter with the grated ${ched}` : ""}. Bake for 15 minutes, until golden and bubbling at the edges.`, 15),
      ];
    },
  },
  // ---------------------------------------------------------------------------
  // Fish and prawns, a few
  {
    key: "tuna-bean-egg-salad", title: () => "tuna, bean and egg salad", cuisine: "Portuguese-style", minutes: 15, meal: ["lunch"],
    summary: "A no-fuss tin salad: tuna and beans with hard-boiled egg, tomato and sharp onion, dressed with oil and lemon.",
    slots: [amt(["tuna-water"], 110, 80, 200), amt(["kidney-beans"], 100, 60, 200), amt(["eggs"], 100, 50, 150, { step: 50 }), vg(["red-onion"], 40, 100, 20), vg(["tomatoes"], 120, 250), OIL(12, 25), opt(["lemon"], 15), SALT, PEPPER, opt(["spices"], 0.5), opt(["coriander"], 5), { any: ["wholemeal-bread", "white-bread"], grams: 40, min: 40, max: 120, step: 40, optional: true }],
    steps: (n, f) => {
      const [tuna, beans, egg, oni, tom, oil, lem, salt, pep, sp, cor, bread] = ns(n, 12);
      return [
        out(`Boil the ${egg} for 8 minutes, until hard-boiled, then cool under cold water, peel and quarter.`, 8),
        meanwhile(out(`${rawPrep([f(3), oni], [f(4), tom])} Drain the ${tuna} and the ${beans} and tip into a bowl with the vegetables${cor ? ` and the chopped ${cor}` : ""}.`)),
        bread ? meanwhile(cookStarch(f(11), bread)) : false,
        out(`${join([oil && `the ${oil}`, lem && `the ${lem} juice`, sp && "the spices (smoked paprika)"]) ? `Dress with ${join([oil && `the ${oil}`, lem && `the ${lem} juice`, sp && "the spices (smoked paprika)"])} and ${season(salt, pep)}` : cap(season(salt, pep))}, then top with the ${egg}${bread ? ` and serve with the ${bread}` : ""}.`),
      ];
    },
  },
  {
    key: "tuna-egg-potato-salad", title: (n) => `tuna, egg and potato salad${n(2) ? " with green beans" : ""}`, cuisine: "French-style", minutes: 30, meal: ["lunch", "dinner"],
    summary: "Warm potato salad with flaked tuna, hard-boiled eggs and tomato in a sharp lemon dressing, with green beans if you have them.",
    slots: [amt(["tuna-water"], 110, 80, 200), amt(["eggs"], 100, 50, 150, { step: 50 }), amt(["green-beans"], 100, 40, 200, { optional: true }), amt(["potatoes"], 200, 100, 350), vg(["tomatoes"], 100, 250), OIL(12, 25), opt(["lemon"], 20), SALT, PEPPER, vg(["red-onion"], 30, 80, 20), opt(["spices"], 0.5)],
    steps: (n, f) => {
      const [tuna, egg, gb, pot, tom, oil, lem, salt, pep, oni, sp] = ns(n, 11);
      return [
        out(`Cut the ${pot} into 2 cm chunks and boil in ${salt ? "salted " : ""}water for 15 minutes. Add the ${egg} for the last 8 minutes, until hard-boiled${gb ? `, and the trimmed ${gb} for the last 4 minutes` : ""}.`, 15),
        out(`Drain, then cool the ${egg} under cold water, peel and quarter. ${rawPrep([f(4), tom], [f(9), oni])}`),
        out(`${join([oil && `the ${oil}`, lem && `the ${lem} juice`, sp && "the spices (dried thyme)"]) ? `Whisk ${join([oil && `the ${oil}`, lem && `the ${lem} juice`, sp && "the spices (dried thyme)"])} and ${season(salt, pep)}` : cap(season(salt, pep))}. Toss the warm ${join([`${pot}`, gb && `${gb}`])} in it.`),
        out(`Add the ${tom} and the drained ${tuna}, flaked, and top with the ${egg}.`),
      ];
    },
  },
  {
    key: "cod-chickpea-stew", title: () => "Spanish-style cod and chickpea stew", cuisine: "Spanish-style", minutes: 35, meal: ["dinner"],
    summary: "Flaky cod poached in a smoky tomato and pepper sauce with chickpeas and wilted spinach.",
    slots: [amt(["cod"], 170, 120, 250), amt(["chickpeas"], 100, 60, 200), amt(["chopped-tomatoes"], 200, 80, 300), vg(["red-pepper"], 100, 200), vg(["red-onion"], 60, 120, 20), amt(["spinach"], 50, 30, 150), oilMin(10, 5, 20), req(["spices"], 3), SALT, PEPPER, garlic(), opt(["lemon"], 15)],
    steps: (n, f) => {
      const [cod, chp, tom, pp, oni, spin, oil, , salt, pep, gar, lem] = ns(n, 12);
      return [
        out(`${prep([f(3), pp], [f(4), oni])} Fry the ${oni} and ${pp}${gar ? ` with the crushed ${gar}` : ""} in the ${oil} for 6 minutes, until soft.`, 6),
        out(`Stir in the spices (smoked paprika and ground cumin), then add the ${tom}, the drained ${chp} and 100 ml of water. Simmer for 10 minutes, until thick. ${cap(season(salt, pep))}.`, 11),
        out(`Nestle the ${cod} into the sauce, cover and cook gently for 6 minutes, until the ${cod} flakes easily. Add the ${spin} for the last minute, until wilted.`, 6),
        out(lem ? `Squeeze over the ${lem} and serve.` : "Serve straight from the pan."),
      ];
    },
  },
  {
    key: "gambas-al-ajillo", title: () => "gambas al ajillo with tomatoes and bread", cuisine: "Spanish-style", minutes: 15, meal: ["lunch", "dinner"],
    summary: "Sizzling garlic prawns in chilli and paprika oil, with a squeeze of lemon, sliced tomatoes and bread to mop up.",
    slots: [amt(["prawns"], 180, 120, 250), req(["garlic"], 12), oilMin(20, 10, 25), req(["spices"], 1.5), req(["lemon"], 20), { any: ["wholemeal-bread", "white-bread"], grams: 80, min: 40, max: 120, step: 40 }, vg(["tomatoes"], 120, 250), SALT, PEPPER],
    steps: (n, f) => {
      const [prawn, gar, oil, , lem, bread, tom, salt, pep] = ns(n, 9);
      return [
        cookStarch(f(5), bread),
        meanwhile(out(`Slice the ${gar} thinly. Warm it in the ${oil} over a low heat for 2 minutes, until just golden, then stir in the spices (chilli flakes and smoked paprika).`, 2)),
        out(`Pat the ${prawn} dry, add to the pan and cook over a high heat for 2–3 minutes, turning once, until pink all over. ${cap(season(salt, pep))}.`, 3),
        out(`Squeeze over the ${lem} and serve with the sliced ${tom} and the ${bread} for mopping up.`),
      ];
    },
  },
  {
    key: "salmon-poke-bowl", title: () => "salmon poke-style rice bowl", cuisine: "East Asian-style", minutes: 25, meal: ["lunch", "dinner"],
    summary: "Seared salmon flaked over rice with cucumber, avocado and a zingy soy, lime and ginger dressing.",
    slots: [amt(["salmon"], 150, 100, 220), { any: ["basmati-rice"], ...DRY }, vg(["cucumber"], 80, 150), amt(["avocado"], 60, 40, 150), req(["soy-sauce"], 14), req(["lime"], 15), OIL(5, 10), opt(["ginger"], 5), opt(["spring-onions"], 20), vg(["carrots"], 40, 120)],
    steps: (n, f) => {
      const [salmon, rice, cuc, avo, soy, lime, oil, gin, spr, car] = ns(n, 10);
      return [
        cookStarch(f(1), rice, ""),
        meanwhile(panFry(f(0), salmon, oil)),
        out(`Mix the ${soy} with the juice of the ${lime}${gin ? ` and the grated ${gin}` : ""}. ${rawPrep([f(2), cuc], [f(9), car], [f(8), spr], [f(3), avo])}`),
        out(`Flake the ${salmon} over the ${rice}, add the vegetables and ${avo} and spoon over the dressing.`),
      ];
    },
  },
  // ---------------------------------------------------------------------------
  // Tofu
  {
    key: "tofu-bhurji", title: () => "tofu bhurji", cuisine: "Indian-style", minutes: 20, meal: ["breakfast", "lunch", "dinner"],
    summary: "Spiced crumbled tofu with onion and tomato, a plant-based take on Indian scrambled eggs.",
    slots: [amt(["tofu"], 200, 120, 280), vg(["red-onion"], 60, 120, 20), vg(["tomatoes"], 100, 200), req(["spices"], 3), oilMin(10), SALT, PEPPER, amt(["spinach"], 40, 30, 100, { optional: true }), { any: ["wholemeal-bread", "white-bread"], grams: 80, min: 40, max: 120, step: 40, optional: true }, opt(["coriander"], 5), opt(["ginger"], 4)],
    steps: (n, f) => {
      const [tofu, oni, tom, , oil, salt, pep, spin, bread, cor, gin] = ns(n, 11);
      return [
        out(`${prep([f(1), oni], [f(2), tom])} Fry the ${oni}${gin ? ` and the grated ${gin}` : ""} in the ${oil} for 5 minutes, until soft, then stir in the spices (turmeric, ground cumin and chilli powder) for 1 minute.`, 6),
        out(`Add the ${tom} and cook for 3 minutes. Pat the ${tofu} dry, crumble it in and fry for 6 minutes, stirring, until golden and heated through. ${cap(season(salt, pep))}.`, 9),
        spin ? out(`Stir in the ${spin} for 1 minute, until wilted.`, 1) : false,
        bread ? meanwhile(cookStarch(f(8), bread)) : false,
        out(`Serve hot${bread ? ` on the ${bread}` : ""}${cor ? `, scattered with the chopped ${cor}` : ""}.`),
      ];
    },
  },
  {
    key: "jerk-tofu-sweet-potato", title: () => "jerk tofu with roast sweet potato", cuisine: "Caribbean-style", minutes: 40, meal: ["dinner"],
    summary: "Crisp jerk-spiced tofu cubes on a tray with sweet potato wedges, finished with lime and fresh spring onion.",
    slots: [amt(["tofu"], 200, 120, 280), amt(["sweet-potato"], 250, 150, 400), amt(["avocado"], 60, 0, 150, { step: 5 }), req(["lime"], 15), oilMin(14, 5, 25), req(["spices"], 3), SALT, PEPPER, opt(["spring-onions"], 20), opt(["soy-sauce"], 8), garlic()],
    steps: (n, f) => {
      const [tofu, sp_, avo, lime, oil, , salt, pep, spr, soy, gar] = ns(n, 11);
      return [
        out(`Heat the oven to 220°C (200°C fan). Cut the ${sp_} into wedges, toss with half the ${oil} and ${season(salt, pep)}, and spread on a baking tray. Roast the ${sp_} for 30 minutes in total, turning halfway.`, 10),
        meanwhile(out(`Pat the ${tofu} dry and cut it into 2 cm cubes. Toss with the rest of the ${oil}${soy ? `, the ${soy}` : ""}, the spices (dried thyme, allspice and paprika)${gar ? ` and the crushed ${gar}` : ""}.`)),
        out(`Add the ${tofu} to the tray and roast alongside the ${sp_} for 20 minutes, until the ${tofu} is golden and crisp at the edges.`, 20),
        out(`Squeeze the juice of the ${lime} over the tray and serve${join([avo && `the sliced ${avo}`, spr && `the sliced ${spr}`]) ? ` with ${join([avo && `the sliced ${avo}`, spr && `the sliced ${spr}`])}` : ""}.`),
      ];
    },
  },
  {
    key: "tofu-shawarma-wraps", title: () => "tofu shawarma wraps with lemon yoghurt", cuisine: "Middle Eastern", minutes: 25, meal: ["lunch", "dinner"],
    summary: "Crisp, spiced tofu in warm wraps with fresh salad and a lemony yoghurt sauce.",
    slots: [amt(["tofu"], 200, 120, 280), amt(["tortilla-wraps"], 124, 62, 186, { step: 62 }), amt(["greek-yogurt-0"], 60, 30, 150), vg(["tomatoes"], 100, 250), vg(["cucumber"], 80, 150), req(["lemon"], 15), req(["spices"], 4), oilMin(12), SALT, PEPPER, vg(["red-onion"], 30, 80, 20), garlic(), opt(["lettuce"], 40)],
    steps: (n, f) => {
      const [tofu, wrap, yog, tom, cuc, lem, , oil, salt, pep, oni, gar, let_] = ns(n, 13);
      return [
        out(`Pat the ${tofu} dry and cut it into 2 cm cubes. Toss with the spices (ground cumin, paprika, ground cinnamon and turmeric), and ${season(salt, pep)}. Fry in the ${oil} over a medium-high heat for 8–10 minutes, turning, until golden and crisp.`, 10),
        meanwhile(out(`Stir the ${yog} with the juice of half the ${lem}${gar ? ` and the crushed ${gar}` : ""}. ${rawPrep([f(3), tom], [f(4), cuc], [f(10), oni], [f(12), let_])}`)),
        meanwhile(warmBread(f(1), wrap)),
        out(`Fill the ${wrap} with the ${tofu}, salad and yoghurt sauce, and add a squeeze of the rest of the ${lem}.`),
      ];
    },
  },
  // ---------------------------------------------------------------------------
  // Pulses, soups and stews from the cupboard
  {
    key: "chickpea-spinach-stew", title: (n) => `Spanish chickpea and spinach stew${n(9) ? " with eggs" : ""}`, cuisine: "Spanish-style", minutes: 30, meal: ["lunch", "dinner"],
    summary: "Smoky paprika chickpeas and soft spinach in a garlicky tomato sauce, with eggs cooked in it if you like.",
    slots: [amt(["chickpeas"], 200, 120, 240), amt(["spinach"], 100, 60, 150), amt(["chopped-tomatoes"], 150, 80, 300), vg(["red-onion"], 60, 120, 20), oilMin(12), req(["spices"], 3), SALT, PEPPER, garlic(8), amt(["eggs"], 100, 50, 150, { optional: true, step: 50 }), { any: ["wholemeal-bread", "white-bread"], grams: 40, min: 40, max: 120, step: 40, optional: true }],
    steps: (n, f) => {
      const [chp, spin, tom, oni, oil, , salt, pep, gar, egg, bread] = ns(n, 11);
      return [
        out(`${prep([f(3), oni])} Soften the ${oni}${gar ? ` and the crushed ${gar}` : ""} in the ${oil} for 4 minutes.`, 4),
        out(`Stir in the spices (smoked paprika and ground cumin) for 1 minute, then add the ${tom}, the drained ${chp} and 100 ml of water. Simmer for 10 minutes, until thick. ${cap(season(salt, pep))}.`, 11),
        out(`Stir in the ${spin} for 2 minutes, until wilted.`, 2),
        egg ? out(`Make a well in the stew for each egg and crack in the ${egg}. Cover and cook gently for 4–5 minutes, until the whites are set and the yolks still runny.`, 5) : false,
        bread ? meanwhile(cookStarch(f(10), bread)) : false,
        out(`Spoon into a bowl${bread ? ` and serve with the ${bread}` : ""}.`),
      ];
    },
  },
  {
    key: "coconut-chickpea-stew", title: () => "Caribbean-style coconut chickpea and sweet potato stew", cuisine: "Caribbean-style", minutes: 35, meal: ["dinner"],
    summary: "Chickpeas and sweet potato in a creamy coconut sauce with thyme, allspice and wilted spinach.",
    slots: [amt(["chickpeas"], 150, 100, 240), amt(["sweet-potato"], 200, 100, 300), amt(["coconut-milk-light"], 120, 50, 200), amt(["spinach"], 60, 30, 150), vg(["red-onion"], 60, 120, 20), oilMin(8, 5, 15), req(["spices"], 3), SALT, PEPPER, garlic(), opt(["ginger"], 5), opt(["lime"], 15)],
    steps: (n, f) => {
      const [chp, sp_, coco, spin, oni, oil, , salt, pep, gar, gin, lime] = ns(n, 12);
      return [
        out(`${prep([f(4), oni])} Soften the ${oni}${gar || gin ? ` with ${join([gar && `the crushed ${gar}`, gin && `the grated ${gin}`])}` : ""} in the ${oil} for 4 minutes, then stir in the spices (dried thyme, allspice and paprika) for 1 minute.`, 5),
        out(`Add the ${sp_}, peeled and cut into 2 cm cubes, the ${coco} and 150 ml of water. Cover and simmer for 15 minutes, until the ${sp_} is tender.`, 15),
        out(`Add the drained ${chp} and simmer for 5 minutes, then stir in the ${spin} for 1 minute, until wilted. ${cap(season(salt, pep))}.`, 6),
        out(lime ? `Squeeze over the ${lime} and serve.` : "Taste, adjust the seasoning and serve."),
      ];
    },
  },
  {
    key: "harira-soup", title: () => "harira-style lentil and chickpea soup", cuisine: "North African-style", minutes: 40, meal: ["lunch", "dinner"],
    summary: "A thick Moroccan-style soup of red lentils, chickpeas and tomato, warm with cinnamon and cumin and lifted with lemon.",
    slots: [amt(["lentils"], 60, 40, 100), amt(["chickpeas"], 80, 40, 200), amt(["chopped-tomatoes"], 200, 80, 300), vg(["red-onion"], 60, 120, 20), vg(["carrots"], 80, 200), req(["stock-cube"], 5), oilMin(8, 5, 15), req(["spices"], 4), SALT, PEPPER, opt(["lemon"], 15), opt(["coriander"], 5), garlic()],
    steps: (n, f) => {
      const [lent, chp, tom, oni, car, stock, oil, , salt, pep, lem, cor, gar] = ns(n, 13);
      return [
        out(`${prep([f(3), oni], [f(4), car])} Soften the ${oni} and ${car}${gar ? ` with the crushed ${gar}` : ""} in the ${oil} for 5 minutes, then stir in the spices (ground cumin, ground cinnamon, turmeric and paprika) for 1 minute.`, 6),
        out(`Add the ${tom}, the ${stock} crumbled into 600 ml of boiling water, and the rinsed ${lent}. Simmer for 20 minutes, stirring now and then, until the ${lent} are soft and the soup is thick.`, 20),
        out(`Add the drained ${chp} and simmer for 5 minutes. ${cap(season(salt, pep))}.`, 5),
        out(`Ladle into bowls${lem || cor ? ` and finish with ${join([lem && `a squeeze of the ${lem}`, cor && `the chopped ${cor}`])}` : ""}.`),
      ];
    },
  },
  {
    key: "lentil-ham-stew", title: () => "Spanish lentil and ham stew", cuisine: "Spanish-style", minutes: 40, meal: ["dinner"],
    summary: "Red lentils simmered with ham, carrot and smoked paprika into a thick, savoury stew that keeps well.",
    slots: [amt(["lentils"], 70, 40, 100), amt(["ham"], 60, 30, 120), vg(["carrots"], 100, 200), vg(["red-onion"], 70, 120, 20), req(["stock-cube"], 5), oilMin(8, 5, 15), req(["spices"], 2), SALT, PEPPER, garlic(), amt(["potatoes"], 100, 100, 250, { optional: true })],
    steps: (n, f) => {
      const [lent, ham, car, oni, stock, oil, , salt, pep, gar, pot] = ns(n, 11);
      return [
        out(`${prep([f(2), car], [f(3), oni])} Cut the ${ham} into strips. Fry the ${ham}, ${oni} and ${car}${gar ? ` with the crushed ${gar}` : ""} in the ${oil} for 6 minutes, until soft and starting to colour.`, 6),
        out(`Stir in the spices (smoked paprika) for 1 minute, then add the rinsed ${lent}${pot ? `, the ${pot} cut into 2 cm cubes` : ""} and the ${stock} crumbled into 500 ml of boiling water.`, 1),
        out(`Simmer for 20 minutes, stirring now and then, until the ${lent} are soft${pot ? ` and the ${pot} are tender` : ""} and the stew is thick. Add a splash of water if it gets too dry.`, 20),
        out(`${cap(season(salt, pep))} and serve in deep bowls.`),
      ];
    },
  },
  {
    key: "bean-ham-potato-stew", title: () => "bean, ham and potato stew", cuisine: "Portuguese-style", minutes: 40, meal: ["dinner"],
    summary: "A hearty one-pot of kidney beans, ham, potato and greens in smoky tomato broth.",
    slots: [amt(["kidney-beans"], 120, 60, 240), amt(["ham"], 60, 30, 120), vg(["carrots"], 80, 200), vg(["red-onion"], 60, 120, 20), amt(["potatoes"], 150, 100, 300), amt(["chopped-tomatoes"], 150, 80, 300), amt(["spinach"], 60, 30, 150, { optional: true }), req(["stock-cube"], 5), oilMin(8, 5, 15), req(["spices"], 2), SALT, PEPPER, garlic()],
    steps: (n, f) => {
      const [beans, ham, car, oni, pot, tom, spin, stock, oil, , salt, pep, gar] = ns(n, 13);
      return [
        out(`${prep([f(2), car], [f(3), oni])} Cut the ${ham} into strips. Fry the ${ham}, ${oni} and ${car}${gar ? ` with the crushed ${gar}` : ""} in the ${oil} for 5 minutes, then stir in the spices (smoked paprika) for 1 minute.`, 6),
        out(`Add the ${pot}, cut into 2 cm cubes, the ${tom} and the ${stock} crumbled into 300 ml of boiling water. Cover and simmer for 18 minutes, until the ${pot} are tender.`, 18),
        out(`Add the drained ${beans}${spin ? ` and the ${spin}` : ""} and simmer for 4 minutes${spin ? `, until the ${spin} has wilted` : ""}. ${cap(season(salt, pep))}.`, 4),
      ];
    },
  },
  {
    key: "carrot-lentil-soup", title: () => "spiced carrot and red lentil soup", cuisine: "Middle Eastern", minutes: 35, meal: ["lunch", "dinner"],
    summary: "Sweet carrot and red lentils simmered with cumin and turmeric into a smooth soup, with a swirl of yoghurt.",
    slots: [amt(["lentils"], 60, 40, 100), amt(["carrots"], 200, 100, 250), vg(["red-onion"], 60, 120, 20), req(["stock-cube"], 5), oilMin(8, 5, 15), req(["spices"], 2), SALT, PEPPER, opt(["lemon"], 15), fat(["greek-yogurt-0"], 40, 100, { optional: true }), garlic(), opt(["coriander"], 5)],
    steps: (n, f) => {
      const [lent, car, oni, stock, oil, , salt, pep, lem, yog, gar, cor] = ns(n, 12);
      return [
        out(`${prep([f(1), car], [f(2), oni])} Soften the ${car} and ${oni}${gar ? ` with the crushed ${gar}` : ""} in the ${oil} for 6 minutes, then stir in the spices (ground cumin and turmeric) for 1 minute.`, 7),
        out(`Add the rinsed ${lent} and the ${stock} crumbled into 600 ml of boiling water. Simmer for 20 minutes, until the ${lent} and ${car} are very soft.`, 20),
        out(`Blend with a stick blender, or mash well with a masher or the back of a fork. ${cap(season(salt, pep))}.`),
        out(`Ladle into bowls${yog || lem || cor ? ` and finish with ${join([yog && `a swirl of the ${yog}`, lem && `a squeeze of the ${lem}`, cor && `the chopped ${cor}`])}` : ""}.`),
      ];
    },
  },
  {
    key: "greek-baked-beans", title: () => "Greek-style baked beans with feta on toast", cuisine: "Greek-style", minutes: 20, meal: ["breakfast", "lunch"],
    summary: "Beans slow-simmered in oregano tomato sauce, piled on toast and topped with salty feta.",
    slots: [amt(["kidney-beans"], 160, 100, 240), amt(["chopped-tomatoes"], 150, 80, 300), vg(["red-onion"], 60, 120, 20), amt(["feta"], 40, 20, 60), { any: ["wholemeal-bread", "white-bread"], grams: 80, min: 40, max: 120, step: 40 }, oilMin(10, 5, 20), opt(["spices"], 1.5), SALT, PEPPER, garlic(), amt(["spinach"], 40, 30, 100, { optional: true })],
    steps: (n, f) => {
      const [beans, tom, oni, feta, bread, oil, sp, salt, pep, gar, spin] = ns(n, 11);
      return [
        out(`${prep([f(2), oni])} Soften the ${oni}${gar ? ` and the crushed ${gar}` : ""} in the ${oil} for 4 minutes.`, 4),
        out(`Add the ${tom}, the drained ${beans}${sp ? " and the spices (dried oregano)" : ""} and simmer for 8 minutes, until thick${spin ? `, stirring in the ${spin} for the last minute` : ""}. ${cap(season(salt, pep))}.`, 8),
        meanwhile(cookStarch(f(4), bread)),
        out(`Pile the beans onto the ${bread} and crumble over the ${feta}.`),
      ];
    },
  },
  // ---------------------------------------------------------------------------
  // Dairy, no-cook and quick
  {
    key: "cottage-cheese-toast-bowl", title: () => "savoury cottage cheese bowl with tomatoes and toast", cuisine: "British", minutes: 10, meal: ["breakfast", "lunch"],
    summary: "Cool cottage cheese with juicy tomato, cucumber and a drizzle of oil, with toast: ten minutes, no cooking.",
    slots: [amt(["cottage-cheese"], 200, 120, 300), vg(["tomatoes"], 150, 250), vg(["cucumber"], 80, 150), { any: ["wholemeal-bread", "white-bread"], grams: 80, min: 40, max: 120, step: 40 }, OIL(8, 15), SALT, PEPPER, opt(["spices"], 0.5), opt(["lemon"], 10), amt(["ham"], 40, 30, 80, { optional: true })],
    steps: (n, f) => {
      const [cot, tom, cuc, bread, oil, salt, pep, sp, lem, ham] = ns(n, 10);
      return [
        cookStarch(f(3), bread),
        out(`${rawPrep([f(1), tom], [f(2), cuc])}${ham ? ` Tear the ${ham} into strips.` : ""}`),
        out(`Spoon the ${cot} into a bowl and top with ${the([tom, cuc, ham])}. ${cap(season(salt, pep))}${oil ? `, drizzle with the ${oil}` : ""}${sp ? ` and sprinkle with the spices (paprika)` : ""}${lem ? `, and squeeze over the ${lem}` : ""}.`),
        out(`Eat with the ${bread}.`),
      ];
    },
  },
  {
    key: "tzatziki-plate", title: () => "tzatziki plate with feta, tomatoes and pitta", cuisine: "Greek-style", minutes: 10, meal: ["lunch"],
    summary: "Thick garlicky cucumber yoghurt with feta, ripe tomatoes and warm pitta: a quick Greek-style meze lunch.",
    slots: [amt(["greek-yogurt-0"], 200, 100, 300), vg(["cucumber"], 100, 150), amt(["feta"], 40, 20, 60), vg(["tomatoes"], 150, 250), amt(["pitta"], 60, 60, 120, { step: 60 }), OIL(8, 20), SALT, PEPPER, opt(["spices"], 1), garlic(3), opt(["lemon"], 10), amt(["chickpeas"], 80, 40, 200, { optional: true })],
    steps: (n, f) => {
      const [yog, cuc, feta, tom, pit, oil, salt, pep, sp, gar, lem, chp] = ns(n, 12);
      return [
        out(`Grate the ${cuc} and squeeze out the water. Stir into the ${yog}${gar ? ` with the crushed ${gar}` : ""}${lem ? ` and the ${lem} juice` : ""}${sp ? " and the spices (dried mint)" : ""}, and ${season(salt, pep)}.`),
        warmBread(f(4), pit),
        out(`${rawPrep([f(3), tom])} Put the tzatziki on a plate${oil ? ` and drizzle with the ${oil}` : ""}. Add the ${tom}${chp ? `, the drained ${chp}` : ""} and the crumbled ${feta}, and serve with the ${pit}.`),
      ];
    },
  },
  {
    key: "caldo-verde-soup", title: () => "caldo verde-style potato, spinach and ham soup", cuisine: "Portuguese-style", minutes: 30, meal: ["lunch", "dinner"],
    summary: "Portuguese-style potato soup, roughly mashed so it's thick, with ribbons of spinach and savoury ham.",
    slots: [amt(["potatoes"], 250, 150, 400), amt(["spinach"], 100, 60, 150), amt(["ham"], 50, 30, 90), vg(["red-onion"], 60, 120, 20), req(["stock-cube"], 5), oilMin(10, 5, 20), SALT, PEPPER, garlic(), opt(["spices"], 0.5)],
    steps: (n, f) => {
      const [pot, spin, ham, oni, stock, oil, salt, pep, gar, sp] = ns(n, 10);
      return [
        out(`${prep([f(3), oni])} Soften the ${oni}${gar ? ` and the crushed ${gar}` : ""} in half the ${oil} for 4 minutes.`, 4),
        out(`Add the ${pot}, peeled and cut into 2 cm cubes, and the ${stock} crumbled into 500 ml of boiling water. Simmer for 15 minutes, until the ${pot} are very tender. Crush about half of them against the side of the pan with a fork.`, 15),
        out(`Cut the ${ham} into strips and add with the ${spin}${sp ? " and the spices (smoked paprika)" : ""}. Simmer for 3 minutes, until the ${spin} has wilted. ${cap(season(salt, pep))}.`, 3),
        out(`Ladle into bowls and drizzle with the rest of the ${oil}.`),
      ];
    },
  },
  {
    key: "pasta-frittata", title: (_n, f) => `${f(1) === "wholewheat-pasta" ? "wholewheat " : ""}pasta frittata`.trim(), cuisine: "Italian", minutes: 25, meal: ["lunch", "dinner"],
    summary: "Last night's pasta trick, done fresh: pasta, eggs and cheddar set in a pan and finished under the grill.",
    slots: [amt(["eggs"], 150, 100, 200, { step: 50 }), { any: PASTA, grams: 60, min: 40, max: 100 }, amt(["cheddar"], 30, 10, 60), amt(["peas"], 60, 40, 150, { optional: true }), amt(["ham"], 40, 30, 80, { optional: true }), vg(["red-onion"], 50, 100, 20), oilMin(8, 5, 15), SALT, PEPPER, opt(["spices"], 0.5)],
    steps: (n, f) => {
      const [egg, pasta, ched, peas, ham, oni, oil, salt, pep, sp] = ns(n, 10);
      return [
        cookStarch(f(1), pasta, salt),
        meanwhile(out(`${prep([f(5), oni])} Fry the ${oni}${ham ? ` and the ${ham}, cut into strips,` : ""} in the ${oil} in a small non-stick frying pan for 4 minutes${peas ? `, adding the ${peas} for the last minute` : ""}.`, 4)),
        out(`Drain the ${pasta}. Beat the ${egg} with most of the grated ${ched}${sp ? " and the spices (mixed herbs)" : ""}, and ${season(salt, pep)}. Stir in the ${pasta}, then pour into the pan and cook over a low heat for 5 minutes, until the base is golden and the egg is nearly set.`, 5),
        out(`Heat the grill to high, scatter over the rest of the ${ched} and grill for 3 minutes, until the egg is set and the top is golden.`, 3),
      ];
    },
  },
// @@END-DISHES
];

export const MORE_TEMPLATES: Template[] = DISHES.map(({ key, ...d }) => ({ id: key, meal: ["lunch", "dinner"] as Meal[], ...d }));
