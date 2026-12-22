/**
 * Twenty minutes or less, most of them fifteen, and built around the protein: chicken cut small so
 * it cooks in 8 minutes, turkey mince, and breads, noodles and couscous that
 * are ready in the time it takes to fry it. Plus breakfasts that reach a
 * high-protein target, which porridge and toast alone cannot.
 */
import type { RecipeStep } from "../types";
import { cap, cookMain, cookStarch, join, meanwhile, MINCE, NAAN, PASTA, PEPPER, PITTA, prep, rawPrep, SALT, season, stirFryVeg, the, warmBread, WRAPS, BREAD, type Cuisine, type Meal, type Name, type Slot, type Steps, type Template } from "./kit";

const amt = (any: string[], grams: number, min: number, max: number, extra: Partial<Slot> = {}): Slot => ({ any, grams, min, max, ...extra });
const req = (any: string[], grams: number): Slot => ({ any, grams });
const opt = (any: string[], grams: number): Slot => ({ any, grams, optional: true });
const CHICKEN = amt(["chicken-breast"], 210, 150, 280);
const TURKEY = amt(["turkey-mince"], 230, 150, 280);
/** Whichever mince you bought. */
const MINCED = amt(MINCE, 230, 150, 280);
const OIL = amt(["olive-oil"], 10, 5, 25, { step: 1 });
const SPICES = (grams = 3): Slot => opt(["spices"], grams);
const TOAST = amt(["wholemeal-bread", "white-bread"], BREAD.grams, 40, 120, { step: 40 });
const eggs = (grams = 100, min = 50, max = 150): Slot => amt(["eggs"], grams, min, max, { step: 50 });
const out = (text: string, minutes?: number): RecipeStep => (minutes ? { text, minutes } : { text });
const ns = (n: Name, k: number) => Array.from({ length: k }, (_, i) => n(i));

interface Dish { key: string; title: string; summary: string; minutes: number; cuisine: Cuisine; meal?: Meal[]; sweet?: boolean; slots: Slot[]; steps: (n: Name, f: Name) => Steps }

const DISHES: Dish[] = [
  {
    key: "quick-chicken-tikka-naan", title: "chicken tikka naan", cuisine: "Indian-style", minutes: 15,
    summary: "Spiced chicken piled onto warm naan with cool yoghurt and crunchy cucumber.",
    slots: [CHICKEN, amt(["naan"], 130, 65, 130, { step: NAAN.step }), amt(["greek-yogurt-0"], 80, 40, 150), req(["cucumber"], 80), req(["lemon"], 20), OIL, SPICES(4), SALT, PEPPER],
    steps: (n, f) => {
      const [chk, naan, yog, cuc, lem, oil, sp, salt, pep] = ns(n, 9);
      return [
        cookMain(f(0), chk, oil, join([sp && "the spices (garam masala, paprika, ground cumin and turmeric)", `half the ${lem} juice`]), salt, pep),
        meanwhile(warmBread(f(1), naan)),
        out(`Dice the ${cuc} and stir it into the ${yog} with the rest of the ${lem} juice.`),
        out(`Pile the chicken onto the ${naan} and spoon over the ${yog}.`),
      ];
    },
  },
  {
    key: "quick-lemon-feta-couscous", title: "lemon chicken couscous with spinach and feta", cuisine: "Greek-style", minutes: 15,
    summary: "Golden lemon chicken over fluffy couscous, with spinach wilted in the same pan and salty feta.",
    slots: [CHICKEN, amt(["couscous"], 80, 40, 130), amt(["spinach"], 80, 40, 150), amt(["feta"], 30, 10, 60), req(["lemon"], 30), OIL, SPICES(2), SALT, PEPPER],
    steps: (n, f) => {
      const [chk, cous, spin, feta, lem, oil, sp, salt, pep] = ns(n, 9);
      return [
        cookMain(f(0), chk, oil, join([sp && "the spices (dried oregano)", `half the ${lem} juice`]), salt, pep),
        meanwhile(cookStarch(f(1), cous, salt)),
        out(`Add the ${spin} to the chicken and stir for 1 minute, until wilted.`, 1),
        out(`Fold the ${cous} through with the rest of the ${lem} juice and crumble over the ${feta}.`),
      ];
    },
  },
  {
    key: "quick-honey-soy-noodles", title: "honey and soy chicken noodles", cuisine: "East Asian-style", minutes: 15,
    summary: "Sticky chicken, soft rice noodles and crisp pepper in a two-ingredient glaze.",
    slots: [CHICKEN, amt(["rice-noodles"], 70, 40, 130), amt(["red-pepper"], 100, 40, 200), amt(["honey"], 12, 5, 25), req(["soy-sauce"], 22), req(["spring-onions"], 25), amt(["olive-oil"], 14, 8, 25, { step: 1 }), opt(["garlic"], 6), PEPPER],
    steps: (n, f) => {
      const [chk, nood, pepper, hon, soy, spr, oil, gar, pep] = ns(n, 9);
      return [
        cookStarch(f(1), nood),
        meanwhile(out(`Slice the ${pepper}, cut the ${chk} into bite-sized pieces and fry both in the ${oil} over a medium-high heat for 8 minutes, turning, until the ${chk} is golden and cooked through with no pink.`, 8)),
        out(`Add ${the([gar && `crushed ${gar}`, hon, soy])} and let it bubble for 1 minute, until sticky.`, 1),
        out(`Toss in the ${nood} and scatter over the ${spr}, sliced${pep ? `, and a grind of ${pep}` : ""}.`),
      ];
    },
  },
  {
    key: "quick-chicken-quesadillas", title: "chicken and cheddar quesadillas", cuisine: "Mexican-style", minutes: 15,
    summary: "Crisp, melting wraps stuffed with smoky chicken and sweetcorn.",
    slots: [CHICKEN, amt(["tortilla-wraps"], WRAPS.grams, 62, 186, { step: 62 }), amt(["cheddar"], 25, 10, 60), amt(["sweetcorn"], 60, 30, 100), amt(["olive-oil"], 6, 3, 20, { step: 1 }), SPICES(3), SALT, PEPPER],
    steps: (n, f) => {
      const [chk, wrap, ched, corn, oil, sp, salt, pep] = ns(n, 8);
      return [
        cookMain(f(0), chk, oil, sp && "the spices (smoked paprika and ground cumin)", salt, pep),
        out(`Stir in the ${corn} for 1 minute to warm through, then tip into a bowl and wipe out the pan.`, 1),
        out(`Grate the ${ched}. Spread the chicken and ${ched} over half of each of the ${wrap}, fold over and press down.`),
        out(`Fry in the dry pan over a medium heat for 1–2 minutes a side, until crisp and the ${ched} has melted. Cut into wedges.`, 3),
      ];
    },
  },
  {
    key: "quick-pesto-chicken-toast", title: "pesto chicken and mozzarella toasts", cuisine: "Italian", minutes: 15,
    summary: "Hot pesto chicken on crisp toast, with mozzarella softening on top and juicy tomatoes.",
    slots: [CHICKEN, TOAST, amt(["pesto"], 15, 8, 30), amt(["mozzarella"], 35, 15, 70), amt(["tomatoes"], 120, 60, 200), amt(["olive-oil"], 6, 3, 20, { step: 1 }), SALT, PEPPER],
    steps: (n, f) => {
      const [chk, bread, pesto, moz, tom, oil, salt, pep] = ns(n, 8);
      return [
        cookMain(f(0), chk, oil, "", salt, pep),
        meanwhile(warmBread(f(1), bread)),
        out(`Halve the ${tom}, add to the chicken and cook for 2 minutes, until they start to soften. Take off the heat and stir in the ${pesto}.`, 2),
        out(`Pile onto the ${bread}, tear over the ${moz} and leave until it starts to soften.`, 1),
      ];
    },
  },
  {
    key: "quick-turkey-tacos", title: "turkey tacos with cheddar and lettuce", cuisine: "Mexican-style", minutes: 15,
    summary: "Smoky turkey mince in warm wraps with cold, crunchy lettuce and sharp cheddar.",
    slots: [TURKEY, amt(["tortilla-wraps"], WRAPS.grams, 62, 186, { step: 62 }), amt(["cheddar"], 15, 5, 40), req(["lettuce"], 50), req(["tomatoes"], 80), amt(["greek-yogurt-0"], 80, 40, 200), amt(["olive-oil"], 5, 2, 15, { step: 1 }), SPICES(4), SALT, PEPPER],
    steps: (n, f) => {
      const [mince, wrap, ched, let_, tom, yog, oil, sp, salt, pep] = ns(n, 10);
      return [
        cookMain(f(0), mince, oil, sp && "the spices (smoked paprika, ground cumin and chilli powder)", salt, pep),
        meanwhile(out(`${rawPrep([f(3), let_], [f(4), tom])} Grate the ${ched}.`)),
        warmBread(f(1), wrap),
        out(`Fill the ${wrap} with the ${mince}, ${join([let_, tom, ched])}, and top with the ${yog}.`),
      ];
    },
  },
  {
    key: "quick-turkey-larb", title: "turkey larb with rice noodles", cuisine: "Thai-style", minutes: 15,
    summary: "Hot, sharp turkey mince with lime and spring onion, over cool noodles and crisp lettuce.",
    slots: [amt(["turkey-mince"], 260, 180, 280), amt(["rice-noodles"], 75, 40, 130), req(["lime"], 30), req(["soy-sauce"], 20), req(["spring-onions"], 30), req(["lettuce"], 70), amt(["olive-oil"], 5, 2, 15, { step: 1 }), opt(["coriander"], 8), SPICES(1)],
    steps: (n, f) => {
      const [mince, nood, lime, soy, spr, let_, oil, cor, sp] = ns(n, 9);
      return [
        cookStarch(f(1), nood),
        meanwhile(out(`Fry the ${mince} in the ${oil} over a high heat for 8 minutes, breaking it up with a spoon, until browned with no pink left.`, 8)),
        out(`Take off the heat and stir in ${the([soy, `${lime} juice`, sp && "spices (chilli flakes)"])}. ${prep([f(4), spr])} Stir them in${cor ? ` with the chopped ${cor}` : ""}.`),
        out(`Shred the ${let_}, top with the ${nood} and spoon over the ${mince} with its juices.`),
      ];
    },
  },
  {
    key: "quick-coconut-curry-noodles", title: "coconut curry chicken noodles", cuisine: "Thai-style", minutes: 15,
    summary: "A fast, fragrant noodle bowl: curry paste fried with chicken, then loosened with coconut milk.",
    slots: [CHICKEN, amt(["rice-noodles"], 75, 40, 130), req(["curry-paste"], 25), amt(["coconut-milk-light"], 130, 60, 200), amt(["green-beans"], 80, 40, 150), req(["lime"], 15), amt(["olive-oil"], 6, 3, 20, { step: 1 }), SALT],
    steps: (n, f) => {
      const [chk, nood, paste, coco, beans, lime, oil, salt] = ns(n, 8);
      return [
        cookStarch(f(1), nood),
        meanwhile(out(`Trim the ${beans} and cut them in half. Cut the ${chk} into bite-sized pieces and fry in the ${oil} over a medium-high heat for 7 minutes, turning, until golden and cooked through with no pink.`, 7)),
        out(`Stir in the ${paste} for 1 minute, then add the ${coco} and ${beans} and simmer for 4 minutes, until the ${beans} are just tender.`, 5),
        out(`Stir in the ${nood} and ${lime} juice, and ${season(salt)}.`),
      ];
    },
  },
  {
    key: "quick-peanut-chicken-noodles", title: "peanut chicken noodles", cuisine: "East Asian-style", minutes: 15,
    summary: "Egg noodles and chicken in a glossy peanut, soy and lime sauce that comes together in a mug.",
    slots: [CHICKEN, amt(["egg-noodles"], 75, 40, 130), amt(["peanut-butter"], 20, 10, 40), req(["soy-sauce"], 18), req(["lime"], 20), amt(["carrots"], 80, 40, 150), amt(["olive-oil"], 6, 3, 20, { step: 1 }), opt(["spring-onions"], 20)],
    steps: (n, f) => {
      const [chk, nood, pb, soy, lime, car, oil, spr] = ns(n, 8);
      return [
        out(`Cut the ${chk} into bite-sized pieces. Fry in the ${oil} over a medium-high heat for 8 minutes, turning, until golden and cooked through with no pink.`, 8),
        meanwhile(cookStarch(f(1), nood)),
        out(`Stir ${the([pb, soy, `${lime} juice`])} together with 3 tbsp of hot water until smooth. ${rawPrep([f(5), car], [f(7), spr])}`),
        out(`Toss the ${nood}, ${car} and sauce with the chicken for 1 minute to heat through${spr ? `, then scatter over the ${spr}` : ""}.`, 1),
      ];
    },
  },
  {
    key: "quick-garlic-butter-chicken", title: "garlic butter chicken with peas and couscous", cuisine: "French-style", minutes: 15,
    summary: "Bite-sized chicken in garlic butter with sweet peas, and couscous to catch the juices.",
    slots: [CHICKEN, amt(["couscous"], 80, 40, 130), amt(["peas"], 90, 40, 150), amt(["butter"], 14, 8, 25, { step: 1 }), req(["garlic"], 9), req(["lemon"], 15), amt(["olive-oil"], 6, 3, 15, { step: 1 }), SALT, PEPPER],
    steps: (n, f) => {
      const [chk, cous, peas, but, gar, lem, oil, salt, pep] = ns(n, 9);
      return [
        cookMain(f(0), chk, oil, "", salt, pep),
        meanwhile(cookStarch(f(1), cous, salt)),
        out(`Add the ${but}, crushed ${gar} and ${peas} to the chicken and cook for 2 minutes, until the ${peas} are hot and the ${gar} smells sweet.`, 2),
        out(`Squeeze over the ${lem} and serve on the ${cous}.`),
      ];
    },
  },
  {
    key: "quick-chicken-gyros-plate", title: "chicken gyros plate", cuisine: "Greek-style", minutes: 15,
    summary: "All of a gyros on one plate: oregano chicken, warm pitta, tomatoes and garlicky yoghurt.",
    slots: [CHICKEN, amt(["pitta"], PITTA.max!, 60, 120, { step: 60 }), amt(["greek-yogurt-0"], 80, 40, 150), req(["tomatoes"], 100), req(["red-onion"], 30), OIL, SPICES(3), opt(["garlic"], 3), SALT, PEPPER],
    steps: (n, f) => {
      const [chk, pit, yog, tom, oni, oil, sp, gar, salt, pep] = ns(n, 10);
      return [
        cookMain(f(0), chk, oil, sp && "the spices (dried oregano and paprika)", salt, pep),
        meanwhile(warmBread(f(1), pit)),
        out(`${rawPrep([f(3), tom], [f(4), oni])}${gar ? ` Stir the crushed ${gar} into the ${yog}.` : ""}`),
        out(`Serve the chicken with the ${pit}, ${tom} and ${oni}, and the ${yog} on the side.`),
      ];
    },
  },
  {
    key: "quick-smoky-chicken-chickpeas", title: "smoky chicken and chickpeas on toast", cuisine: "Spanish-style", minutes: 15,
    summary: "A tapas-style pan of paprika chicken, chickpeas and tomatoes, spooned over toast.",
    slots: [CHICKEN, amt(["chickpeas"], 90, 40, 160), amt(["tomatoes"], 130, 60, 200), TOAST, amt(["spinach"], 50, 30, 100), OIL, SPICES(3), opt(["garlic"], 6), SALT, PEPPER],
    steps: (n, f) => {
      const [chk, chp, tom, bread, spin, oil, sp, gar, salt, pep] = ns(n, 10);
      return [
        cookMain(f(0), chk, oil, sp && "the spices (smoked paprika and ground cumin)", salt, pep),
        out(`Halve the ${tom}. Add them with the drained ${chp}${gar ? ` and crushed ${gar}` : ""} and cook for 3 minutes, until the ${tom} burst.`, 3),
        meanwhile(warmBread(f(3), bread)),
        out(`Stir the ${spin} through until it wilts, then spoon over the ${bread}.`),
      ];
    },
  },
  {
    key: "quick-chicken-broccoli-noodles", title: "ginger chicken and broccoli noodles", cuisine: "East Asian-style", minutes: 15,
    summary: "The fakeaway standard: chicken, broccoli and noodles in a gingery soy sauce.",
    slots: [CHICKEN, amt(["egg-noodles"], 80, 40, 130), amt(["broccoli"], 120, 60, 200), req(["ginger"], 8), req(["soy-sauce"], 22), amt(["olive-oil"], 16, 8, 25, { step: 1 }), opt(["garlic"], 6), PEPPER],
    steps: (n, f) => {
      const [chk, nood, broc, gin, soy, oil, gar, pep] = ns(n, 8);
      return [
        out(`Cut the ${chk} into bite-sized pieces. Fry in the ${oil} over a medium-high heat for 8 minutes, turning, until golden and cooked through with no pink.`, 8),
        meanwhile(cookStarch(f(1), nood)),
        stirFryVeg([[f(2), broc]], "the chicken"),
        out(`Grate in the ${gin}${gar ? ` and ${gar}` : ""}, add the ${soy} and ${nood}, and toss for 1 minute${pep ? `. Finish with ${pep}` : ""}.`, 1),
      ];
    },
  },
  {
    key: "quick-turkey-couscous", title: "turkey and carrot couscous with yoghurt", cuisine: "Middle Eastern", minutes: 15,
    summary: "Warmly spiced turkey mince over couscous, with grated carrot and cool yoghurt.",
    slots: [TURKEY, amt(["couscous"], 80, 40, 130), amt(["carrots"], 80, 40, 150), amt(["greek-yogurt-0"], 80, 40, 200), req(["lemon"], 20), amt(["olive-oil"], 5, 2, 15, { step: 1 }), SPICES(4), SALT, PEPPER],
    steps: (n, f) => {
      const [mince, cous, car, yog, lem, oil, sp, salt, pep] = ns(n, 9);
      return [
        cookMain(f(0), mince, oil, sp && "the spices (ground cumin, paprika and cinnamon)", salt, pep),
        meanwhile(cookStarch(f(1), cous, salt)),
        out(`Grate the ${car} and fork it through the ${cous} with the ${lem} juice.`),
        out(`Top with the ${mince} and spoon over the ${yog}.`),
      ];
    },
  },
  {
    key: "quick-fajita-couscous", title: "chicken fajita couscous", cuisine: "Mexican-style", minutes: 15,
    summary: "Everything in a fajita, on couscous instead of wraps: smoky chicken, peppers and lime.",
    slots: [CHICKEN, amt(["couscous"], 80, 40, 130), amt(["red-pepper"], 120, 60, 200), req(["lime"], 20), amt(["cheddar"], 20, 5, 50), amt(["olive-oil"], 12, 8, 25, { step: 1 }), SPICES(4), SALT, PEPPER],
    steps: (n, f) => {
      const [chk, cous, pepper, lime, ched, oil, sp, salt, pep] = ns(n, 9);
      return [
        out(`Slice the ${pepper} and cut the ${chk} into strips. ${cap(join([sp && "toss with the spices (smoked paprika, ground cumin and chilli powder)", season(salt, pep)]))}.`),
        out(`Fry both in the ${oil} over a medium-high heat for 8 minutes, turning, until the ${chk} is golden and cooked through with no pink.`, 8),
        meanwhile(cookStarch(f(1), cous, salt)),
        out(`Fork the ${lime} juice through the ${cous}, top with the ${chk} and ${pepper}, and grate over the ${ched}.`),
      ];
    },
  },
  {
    key: "quick-garlic-prawn-couscous", title: "garlic prawn couscous with peas", cuisine: "Mediterranean", minutes: 12,
    summary: "Pink, garlicky prawns and peas over lemony couscous, with feta crumbled on top.",
    slots: [amt(["prawns"], 250, 150, 280), amt(["couscous"], 80, 40, 130), amt(["peas"], 100, 40, 180), amt(["feta"], 30, 15, 60), req(["garlic"], 9), req(["lemon"], 25), OIL, opt(["spices"], 1), SALT, PEPPER],
    steps: (n, f) => {
      const [pr, cous, peas, feta, gar, lem, oil, sp, salt, pep] = ns(n, 10);
      return [
        cookStarch(f(1), cous, salt),
        out(`Pat the ${pr} dry and ${season(salt, pep)}. Fry ${sp ? `with the spices (chilli flakes) ` : ""}in the ${oil} over a high heat for 2–3 minutes, turning once, until pink all over.`, 3),
        out(`Add the crushed ${gar} and ${peas} and cook for 2 minutes, until hot.`, 2),
        out(`Stir in the ${cous} and ${lem} juice, and crumble over the ${feta}.`),
      ];
    },
  },
  // Breakfasts
  {
    key: "quick-cottage-scramble-ham", title: "cottage cheese scramble with ham on toast", cuisine: "British", minutes: 10, meal: ["breakfast", "lunch"],
    summary: "Cottage cheese melts into the eggs for a creamy scramble with twice the protein.",
    slots: [eggs(150, 100, 200), amt(["cottage-cheese"], 180, 100, 300), amt(["ham"], 90, 60, 120), TOAST, amt(["butter"], 6, 3, 15, { step: 1 }), SALT, PEPPER],
    steps: (n, f) => {
      const [egg, cot, ham, bread, but, salt, pep] = ns(n, 7);
      return [
        warmBread(f(3), bread),
        out(`Beat the ${egg} with the ${cot} and ${season(salt, pep)}.`),
        out(`Melt the ${but} in a non-stick pan over a low heat, pour in the ${egg} and stir gently for 3–4 minutes, until just set.`, 4),
        out(`Tear the ${ham} over the ${bread} and spoon the ${egg} on top.`),
      ];
    },
  },
  {
    key: "quick-turkey-patties-eggs", title: "turkey breakfast patties with eggs on toast", cuisine: "American-style", minutes: 15, meal: ["breakfast", "lunch"],
    summary: "Thin, herby turkey patties that taste of sausage, with fried eggs and toast.",
    slots: [amt(["turkey-mince"], 190, 120, 250), eggs(), TOAST, amt(["tomatoes"], 100, 50, 200), amt(["olive-oil"], 6, 4, 20, { step: 1 }), SPICES(2), SALT, PEPPER, amt(["cottage-cheese"], 60, 0, 150)],
    steps: (n, f) => {
      const [mince, egg, bread, tom, oil, sp, salt, pep, cot] = ns(n, 9);
      return [
        out(`Mix the ${mince}${sp ? " with the spices (dried thyme and paprika)" : ""}, ${season(salt, pep)}, and press into 3 thin patties.`),
        out(`Fry the patties in the ${oil} over a medium-high heat for 4 minutes a side, until browned and the ${mince} has no pink left in the middle. Lift out.`, 8),
        out(`Halve the ${tom}. Fry them in the same pan with the ${egg} for 3 minutes, until the whites are set.`, 3),
        meanwhile(warmBread(f(2), bread)),
        out(`Pile everything onto the ${bread}${cot ? `, with the ${cot} on the side` : ""}.`),
      ];
    },
  },
  {
    key: "quick-chicken-egg-wrap", title: "chicken, egg and cheddar breakfast wrap", cuisine: "American-style", minutes: 15, meal: ["breakfast", "lunch"],
    summary: "A drive-through breakfast made at home, with real chicken and soft egg.",
    slots: [amt(["chicken-breast"], 160, 100, 250), eggs(), amt(["tortilla-wraps"], WRAPS.grams, 62, 186, { step: 62 }), amt(["cheddar"], 15, 5, 40), amt(["olive-oil"], 6, 3, 15, { step: 1 }), SPICES(2), SALT, PEPPER],
    steps: (n, f) => {
      const [chk, egg, wrap, ched, oil, sp, salt, pep] = ns(n, 8);
      return [
        cookMain(f(0), chk, oil, sp && "the spices (smoked paprika)", salt, pep),
        out(`Push the chicken to one side, pour in the beaten ${egg} and stir for 2 minutes, until just set.`, 2),
        warmBread(f(2), wrap),
        out(`Fill the ${wrap} with the chicken and ${egg}, grate over the ${ched} and roll up.`),
      ];
    },
  },
  {
    key: "quick-cottage-oat-pancakes", title: "cottage cheese and oat pancakes with yoghurt", cuisine: "American-style", minutes: 15, meal: ["breakfast"], sweet: true,
    summary: "Blender pancakes that are fluffy and filling, under thick yoghurt and berries.",
    slots: [amt(["cottage-cheese"], 200, 100, 300), eggs(), amt(["oats"], 65, 40, 100), amt(["greek-yogurt-0"], 250, 100, 400), amt(["blueberries"], 60, 30, 120), amt(["butter"], 10, 5, 25, { step: 1 }), amt(["honey"], 8, 0, 20, { step: 1 })],
    steps: (n) => {
      const [cot, egg, oats, yog, blu, but, hon] = ns(n, 7);
      return [
        out(`Blend the ${cot}, ${egg} and ${oats} until smooth, and leave for 2 minutes to thicken.`, 2),
        out(`Melt half the ${but} in a non-stick pan over a medium heat. Fry half the batter in small rounds for 2–3 minutes a side, until golden and the ${egg} are set through. Repeat with the rest.`, 11),
        out(`Stack up, spoon over the ${yog} and scatter with the ${blu}${hon ? `. Drizzle with the ${hon}` : ""}.`),
      ];
    },
  },
  {
    key: "quick-whipped-yoghurt-bowl", title: "whipped yoghurt and cottage cheese bowl with banana", cuisine: "British", minutes: 5, meal: ["breakfast"], sweet: true,
    summary: "No cooking: yoghurt and cottage cheese whipped smooth, with muesli, banana and peanut butter.",
    slots: [amt(["greek-yogurt-0"], 320, 200, 400), amt(["cottage-cheese"], 200, 100, 300), amt(["muesli"], 50, 40, 100), amt(["bananas"], 70, 40, 120), amt(["peanut-butter"], 25, 10, 40)],
    steps: (n) => {
      const [yog, cot, mue, ban, pb] = ns(n, 5);
      return [
        out(`Blend the ${yog} and ${cot} until smooth and thick, or beat hard with a fork.`),
        out(`Spoon into a bowl and slice over the ${ban}.`),
        out(`Scatter with the ${mue} and drop on the ${pb} in small spoonfuls.`),
      ];
    },
  },
  {
    key: "quick-ham-egg-muffin", title: "ham, egg and mozzarella breakfast stack", cuisine: "American-style", minutes: 10, meal: ["breakfast", "lunch"],
    summary: "Ham, a folded omelette and melted mozzarella between two slices of toast.",
    slots: [amt(["ham"], 110, 60, 120), eggs(150, 100, 200), TOAST, amt(["mozzarella"], 30, 10, 60), amt(["cottage-cheese"], 150, 60, 250), amt(["butter"], 4, 2, 15, { step: 1 }), SALT, PEPPER],
    steps: (n, f) => {
      const [ham, egg, bread, moz, cot, but, salt, pep] = ns(n, 8);
      return [
        out(`Beat the ${egg} and ${season(salt, pep)}. Cook in the ${but} in a non-stick pan over a medium heat for 2 minutes, until nearly set.`, 2),
        out(`Lay the ${ham} and torn ${moz} on one half, fold over and cook for 1 minute more, until the ${moz} melts.`, 1),
        warmBread(f(2), bread),
        out(`Spread the ${bread} with the ${cot} and sandwich the ${egg} between.`),
      ];
    },
  },
  // From a small shop: mince, bread, beans, pasta and tins
  {
    key: "quick-sloppy-joe-toasts", title: "sloppy joe toasts", cuisine: "American-style", minutes: 15,
    summary: "Saucy mince and beans under melted cheddar, eaten with a knife and fork.",
    slots: [MINCED, amt(["baked-beans"], 150, 100, 300), TOAST, amt(["cheddar"], 15, 0, 40), amt(["red-onion"], 50, 30, 100), amt(["olive-oil"], 4, 2, 15, { step: 1 }), SPICES(2), SALT, PEPPER],
    steps: (n, f) => {
      const [mince, beans, bread, ched, oni, oil, sp, salt, pep] = ns(n, 9);
      return [
        out(`Finely chop the ${oni}. Fry it with the ${mince} in the ${oil} over a high heat for 8 minutes, breaking it up with a spoon, until browned with no pink left.`, 8),
        out(`Stir in the ${beans}${sp ? " and the spices (smoked paprika and chilli powder)" : ""} and simmer for 3 minutes, until thick. ${cap(season(salt, pep))}.`, 3),
        meanwhile(warmBread(f(2), bread)),
        out(`Spoon over the ${bread}${ched ? ` and grate over the ${ched}` : ""}.`),
      ];
    },
  },
  {
    key: "quick-smashed-patties", title: "smashed burger patties with carrot slaw", cuisine: "American-style", minutes: 15,
    summary: "Thin, crisp-edged patties on toast with a quick slaw instead of chips.",
    slots: [MINCED, TOAST, amt(["carrots"], 100, 50, 200), amt(["greek-yogurt-0"], 60, 0, 200, { optional: true }), amt(["cheddar"], 15, 0, 40), amt(["red-onion"], 30, 20, 80), amt(["olive-oil"], 4, 2, 15, { step: 1 }), SALT, PEPPER],
    steps: (n, f) => {
      const [mince, bread, car, yog, ched, oni, oil, salt, pep] = ns(n, 9);
      return [
        out(`Grate the ${car} and finely slice the ${oni}. Mix them${yog ? ` with the ${yog}` : " together"}, and ${season(salt)}.`),
        out(`Shape the ${mince} into 3 loose balls. Press them flat in the hot ${oil} and fry over a high heat for 3–4 minutes a side, until crisp at the edges with no pink left.${pep ? ` Grind over the ${pep}.` : ""}`, 8),
        meanwhile(warmBread(f(1), bread)),
        out(`Stack the patties on the ${bread}${ched ? `, grate over the ${ched}` : ""} and serve with the ${car}.`),
      ];
    },
  },
  {
    key: "quick-mince-onion-pasta", title: "mince and onion pasta", cuisine: "Italian", minutes: 20,
    summary: "Browned mince and sweet onion in a savoury stock sauce that clings to the pasta.",
    slots: [MINCED, amt(PASTA, 85, 40, 130), amt(["red-onion"], 80, 40, 150), amt(["cheddar"], 15, 0, 40), req(["stock-cube"], 5), amt(["olive-oil"], 4, 2, 15, { step: 1 }), opt(["spices"], 1), SALT, PEPPER, opt(["carrots"], 60)],
    steps: (n, f) => {
      const [mince, pasta, oni, ched, stock, oil, sp, salt, pep, car] = ns(n, 10);
      return [
        cookStarch(f(1), pasta, salt),
        meanwhile(out(`Slice the ${oni}${car ? ` and grate the ${car}` : ""}. Fry ${car ? "both" : "it"} with the ${mince} in the ${oil} over a high heat for 8 minutes, breaking it up with a spoon, until browned with no pink left.`, 8)),
        out(`Crumble in the ${stock}${sp ? ", add the spices (mixed herbs)" : ""} and pour in a ladleful of the pasta water. Simmer for 3 minutes, until glossy.`, 3),
        out(`Toss with the ${pasta}${ched ? ` and grated ${ched}` : ""}${pep ? `, and finish with ${pep}` : ""}.`),
      ];
    },
  },
  {
    key: "quick-soy-mince-rice", title: "soy mince and carrot rice", cuisine: "East Asian-style", minutes: 20,
    summary: "Sticky, savoury mince over plain rice, cooked in the time the rice takes.",
    slots: [MINCED, amt(["basmati-rice"], 80, 40, 130), amt(["carrots"], 90, 40, 150), req(["soy-sauce"], 20), amt(["honey"], 8, 0, 20, { step: 1 }), opt(["garlic"], 6), amt(["olive-oil"], 4, 2, 15, { step: 1 }), amt(["red-onion"], 50, 30, 100), PEPPER],
    steps: (n, f) => {
      const [mince, rice, car, soy, hon, gar, oil, oni, pep] = ns(n, 9);
      return [
        cookStarch(f(1), rice, ""),
        meanwhile(out(`Slice the ${oni} and fry with the ${mince} in the ${oil} over a high heat for 8 minutes, breaking it up with a spoon, until browned with no pink left.`, 8)),
        out(`Grate the ${car} and add with ${the([gar && `crushed ${gar}`, soy, hon])}. Fry for 2 minutes, until sticky.`, 2),
        out(`Spoon over the ${rice}${pep ? ` and finish with ${pep}` : ""}.`),
      ];
    },
  },
  {
    key: "quick-tuna-melts", title: "tuna and cottage cheese melts", cuisine: "American-style", minutes: 10,
    summary: "A tuna melt with cottage cheese doing the job of mayonnaise, bubbling under the grill.",
    slots: [amt(["tuna-water"], 145, 100, 220), amt(["cottage-cheese"], 150, 80, 250), TOAST, amt(["cheddar"], 40, 20, 60), amt(["sweetcorn"], 60, 30, 100), opt(["spring-onions"], 15), PEPPER],
    steps: (n, f) => {
      const [tuna, cot, bread, ched, corn, spr, pep] = ns(n, 7);
      return [
        warmBread(f(2), bread),
        out(`Drain the ${tuna} and mix with the ${cot}, ${corn}${spr ? ` and sliced ${spr}` : ""}${pep ? `. Add a good grind of ${pep}` : ""}.`),
        out(`Pile onto the ${bread}, grate over the ${ched} and put under a hot grill for 3 minutes, until bubbling.`, 3),
      ];
    },
  },
  {
    key: "quick-tuna-chickpea-couscous", title: "tuna and chickpea couscous with lemon", cuisine: "Mediterranean", minutes: 10,
    summary: "Kettle on, two tins open: a proper dinner with no pan to wash.",
    slots: [amt(["tuna-water"], 180, 120, 220), amt(["couscous"], 50, 40, 110), amt(["chickpeas"], 80, 40, 160), amt(["feta"], 35, 10, 60), req(["lemon"], 30), amt(["olive-oil"], 10, 4, 25, { step: 1 }), amt(["tomatoes"], 100, 50, 200), SALT, PEPPER],
    steps: (n, f) => {
      const [tuna, cous, chp, feta, lem, oil, tom, salt, pep] = ns(n, 9);
      return [
        cookStarch(f(1), cous, salt),
        out(`Drain the ${tuna} and ${chp}. ${rawPrep([f(6), tom])}`),
        out(`Fork them through the ${cous} with the ${oil} and ${lem} juice, crumble in the ${feta} and ${season("", pep)}.`),
      ];
    },
  },
  // Vegetarian
  {
    key: "quick-tofu-shakshuka", title: "tofu shakshuka", cuisine: "Middle Eastern", minutes: 20, meal: ["breakfast", "lunch", "dinner"],
    summary: "Eggs set in spiced tomatoes, with golden tofu crumbled in to make it a full meal.",
    slots: [amt(["tofu"], 200, 120, 280), eggs(150, 100, 200), amt(["chopped-tomatoes"], 250, 150, 400), TOAST, amt(["olive-oil"], 5, 3, 15, { step: 1 }), opt(["garlic"], 6), SPICES(4), SALT, PEPPER, amt(["greek-yogurt-0"], 120, 0, 300)],
    steps: (n, f) => {
      const [tofu, egg, tom, bread, oil, gar, sp, salt, pep, yog] = ns(n, 10);
      return [
        out(`Crumble the ${tofu} and fry in the ${oil} over a high heat for 6 minutes, until golden.`, 6),
        out(`Add the ${tom}${gar ? ` and crushed ${gar}` : ""}${sp ? `${gar ? "," : ""} with the spices (ground cumin, paprika and chilli flakes)` : ""}, ${season(salt, pep)}, and simmer for 4 minutes.`, 4),
        out(`Make hollows, crack in the ${egg}, cover and cook for 5 minutes, until the whites are set.`, 5),
        meanwhile(warmBread(f(3), bread)),
        out(`Serve ${yog ? `with the ${yog} and ${bread}` : `on the ${bread}`}.`),
      ];
    },
  },
  {
    key: "quick-tofu-peanut-noodles", title: "crisp tofu noodles with peanut sauce", cuisine: "East Asian-style", minutes: 20,
    summary: "Golden tofu and egg noodles in a warm peanut and lime sauce.",
    slots: [amt(["tofu"], 280, 150, 280), amt(["egg-noodles"], 75, 40, 130), amt(["peanut-butter"], 10, 5, 40), req(["soy-sauce"], 20), req(["lime"], 20), amt(["broccoli"], 150, 60, 250), amt(["olive-oil"], 3, 2, 15, { step: 1 })],
    steps: (n, f) => {
      const [tofu, nood, pb, soy, lime, broc, oil] = ns(n, 7);
      return [
        out(`Pat the ${tofu} dry and cut into 2 cm cubes. Fry in the ${oil} over a medium-high heat for 8–10 minutes, turning, until golden and crisp.`, 10),
        meanwhile(cookStarch(f(1), nood)),
        stirFryVeg([[f(5), broc]], "the tofu"),
        out(`Stir ${the([pb, soy, `${lime} juice`])} together with 3 tbsp of hot water, then toss with the ${nood} and ${tofu}.`),
      ];
    },
  },
  // More chicken
  {
    key: "quick-chutney-chicken-wraps", title: "mango chutney chicken wraps", cuisine: "Indian-style", minutes: 15,
    summary: "Sweet, sticky curried chicken with cool yoghurt and crunchy lettuce.",
    slots: [CHICKEN, amt(["tortilla-wraps"], WRAPS.grams, 62, 186, { step: 62 }), amt(["mango-chutney"], 15, 5, 30), amt(["greek-yogurt-0"], 60, 30, 150), req(["lettuce"], 50), amt(["olive-oil"], 10, 5, 25, { step: 1 }), SPICES(3), SALT, PEPPER],
    steps: (n, f) => {
      const [chk, wrap, chut, yog, let_, oil, sp, salt, pep] = ns(n, 9);
      return [
        cookMain(f(0), chk, oil, sp && "the spices (curry powder)", salt, pep),
        out(`Stir in the ${chut} for 1 minute, until sticky.`, 1),
        warmBread(f(1), wrap),
        out(`Shred the ${let_} and pile into the ${wrap} with the chicken and ${yog}. Roll up tightly.`),
      ];
    },
  },
  {
    key: "quick-chicken-avocado-toast", title: "chicken and smashed avocado toast", cuisine: "American-style", minutes: 15,
    summary: "Avocado toast that counts as dinner: hot paprika chicken, lime and tomatoes.",
    slots: [CHICKEN, TOAST, amt(["avocado"], 70, 40, 130), req(["lime"], 15), amt(["tomatoes"], 100, 50, 200), amt(["olive-oil"], 6, 3, 20, { step: 1 }), SPICES(2), SALT, PEPPER, amt(["chickpeas"], 60, 30, 160)],
    steps: (n, f) => {
      const [chk, bread, avo, lime, tom, oil, sp, salt, pep, chp] = ns(n, 10);
      return [
        cookMain(f(0), chk, oil, sp && "the spices (smoked paprika)", salt, pep),
        out(`Add the drained ${chp} to the chicken for 2 minutes to warm through.`, 2),
        meanwhile(warmBread(f(1), bread)),
        out(`Mash the ${avo} with the ${lime} juice and spread over the ${bread}. ${rawPrep([f(4), tom])}`),
        out(`Top with the chicken, ${chp} and ${tom}.`),
      ];
    },
  },
  {
    key: "quick-sweet-sour-noodles", title: "sweet and sour chicken noodles", cuisine: "East Asian-style", minutes: 15,
    summary: "Pineapple, peppers and soy make the sauce, with no jar and no deep frying.",
    slots: [CHICKEN, amt(["egg-noodles"], 70, 40, 130), amt(["pineapple"], 90, 40, 150), amt(["red-pepper"], 90, 40, 180), req(["soy-sauce"], 22), amt(["olive-oil"], 16, 8, 25, { step: 1 }), opt(["ginger"], 6), opt(["spring-onions"], 20)],
    steps: (n, f) => {
      const [chk, nood, pine, pepper, soy, oil, gin, spr] = ns(n, 8);
      return [
        out(`Slice the ${pepper} and cut the ${chk} into bite-sized pieces. Fry both in the ${oil} over a medium-high heat for 8 minutes, turning, until the ${chk} is golden and cooked through with no pink.`, 8),
        meanwhile(cookStarch(f(1), nood)),
        out(`Add the ${pine}, ${soy}${gin ? ` and grated ${gin}` : ""} and let it bubble for 2 minutes, until glossy.`, 2),
        out(`Toss in the ${nood}${spr ? ` and scatter over the sliced ${spr}` : ""}.`),
      ];
    },
  },
  {
    key: "quick-chicken-mushroom-pasta", title: "chicken and mushroom pasta with soft cheese", cuisine: "Italian", minutes: 20,
    summary: "Soft cheese and a splash of pasta water make a silky sauce with no cream.",
    slots: [CHICKEN, amt(PASTA, 75, 40, 130), amt(["mushrooms"], 120, 60, 200), amt(["cream-cheese-light"], 50, 20, 80), amt(["parmesan"], 8, 3, 25), opt(["garlic"], 6), amt(["olive-oil"], 8, 4, 25, { step: 1 }), SALT, PEPPER],
    steps: (n, f) => {
      const [chk, pasta, mush, soft, parm, gar, oil, salt, pep] = ns(n, 9);
      return [
        cookStarch(f(1), pasta, salt),
        meanwhile(out(`Slice the ${mush} and cut the ${chk} into bite-sized pieces. Fry both in the ${oil} over a medium-high heat for 9 minutes, turning, until the ${chk} is golden and cooked through with no pink.`, 9)),
        out(`Stir in the ${soft}${gar ? `, crushed ${gar}` : ""} and a splash of the pasta water for 1 minute, until smooth.`, 1),
        out(`Toss with the ${pasta}, grate over the ${parm} and ${season("", pep)}.`),
      ];
    },
  },
  {
    key: "quick-chicken-sweetcorn-soup", title: "chicken and sweetcorn noodle soup", cuisine: "East Asian-style", minutes: 15,
    summary: "The takeaway starter made big enough for dinner, with ribbons of egg.",
    slots: [amt(["chicken-breast"], 190, 130, 280), amt(["egg-noodles"], 70, 40, 130), amt(["sweetcorn"], 90, 40, 150), eggs(50, 50, 100), req(["stock-cube"], 7), req(["soy-sauce"], 10), amt(["olive-oil"], 10, 4, 25, { step: 1 }), opt(["ginger"], 6), opt(["spring-onions"], 20)],
    steps: (n, f) => {
      const [chk, nood, corn, egg, stock, soy, oil, gin, spr] = ns(n, 9);
      return [
        out(`Cut the ${chk} into thin strips and fry in the ${oil}${gin ? ` with the grated ${gin}` : ""} for 6 minutes, until cooked through with no pink.`, 6),
        out(`Pour in 500 ml of boiling water, crumble in the ${stock}, and add the ${corn} and ${nood}. Simmer for 4 minutes, until the ${nood} are tender.`, 4),
        out(`Beat the ${egg} and pour in slowly while stirring, until set in ribbons. Add the ${soy}${spr ? ` and the sliced ${spr}` : ""}.`),
      ];
    },
  },
  {
    key: "quick-turkey-breakfast-hash", title: "turkey and pepper breakfast hash with eggs", cuisine: "American-style", minutes: 20, meal: ["breakfast", "lunch"],
    summary: "Browned turkey, sweet peppers and an egg on top, all from one pan.",
    slots: [amt(["turkey-mince"], 180, 120, 250), eggs(), amt(["red-pepper"], 100, 50, 200), TOAST, amt(["cheddar"], 10, 0, 40), amt(["olive-oil"], 4, 2, 15, { step: 1 }), SPICES(3), SALT, PEPPER, amt(["chickpeas"], 70, 30, 160)],
    steps: (n, f) => {
      const [mince, egg, pepper, bread, ched, oil, sp, salt, pep, chp] = ns(n, 10);
      return [
        out(`Dice the ${pepper} and fry with the ${mince} in the ${oil} over a high heat for 8 minutes, breaking it up with a spoon, until browned with no pink left.`, 8),
        out(`Add the drained ${chp}${sp ? " and the spices (smoked paprika and ground cumin)" : ""} for 1 minute, and ${season(salt, pep)}.`, 1),
        out(`Make hollows, crack in the ${egg}, cover and cook for 4 minutes, until the whites are set.`, 4),
        meanwhile(warmBread(f(3), bread)),
        out(`Serve from the pan with the ${bread}${ched ? `, with the ${ched} grated over` : ""}.`),
      ];
    },
  },
];

export const QUICK_TEMPLATES: Template[] = DISHES.map(({ key, title, ...d }) => ({ id: key, meal: ["lunch", "dinner"] as Meal[], ...d, title: () => title }));
