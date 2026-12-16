/**
 * Mexican-style: fajitas, burritos, quesadillas, enchiladas, tacos, nachos
 * and bowls. A smoky cumin and paprika rub, something fresh and sharp to
 * finish (lime, tomato, yoghurt), and the wraps warmed or crisped.
 */
import {
  cookMain, cookStarch, DRY, family, inFat, join, meanwhile, oil, PEPPER, rawPrep, SALT, sentence, shift, the, warmBread, WRAPS,
  type Name, type Slot, type Steps, type Template,
} from "./kit";

const opt = (any: string[], grams: number, extra: Partial<Slot> = {}): Slot => ({ any, grams, optional: true, ...extra });
const req = (any: string[], grams: number, extra: Partial<Slot> = {}): Slot => ({ any, grams, ...extra });
const CHICKEN: Slot = { any: ["chicken-breast", "chicken-thigh"], grams: 150, min: 100, max: 230 };
const MINCE_T: Slot = { any: ["turkey-mince"], grams: 150, min: 100, max: 230 };
const BEANS: Slot = { any: ["kidney-beans"], grams: 120, min: 80, max: 220 };
const RUB = "the spices (ground cumin, smoked paprika and chilli powder)";
const B = 6;

interface Mex {
  key: string;
  title: (n: Name, m: Name) => string;
  summary: string;
  protein?: Slot;
  base: Slot;
  meal?: Template["meal"];
  minutes?: number;
  slots: Slot[];
  steps: (n: Name, f: Name, m: Name, fm: Name) => Steps;
}

/** 0 protein, 1 wraps or rice, 2 oil, 3 salt, 4 black pepper, 5 spices, then the dish's own slots. */
function mex(d: Mex): Omit<Template, "id"> & { key: string } {
  return {
    key: d.key,
    title: (n) => d.title(n, shift(n, B)),
    summary: d.summary,
    minutes: d.minutes ?? 25,
    meal: d.meal ?? ["lunch", "dinner"],
    cuisine: "Mexican-style",
    slots: [d.protein ?? CHICKEN, d.base, oil(10, 25), SALT, PEPPER, req(["spices"], 3), ...d.slots],
    steps: (n, f) => d.steps(n, f, shift(n, B), shift(f, B)),
  };
}

const TORTILLAS: Slot = { any: ["tortilla-wraps"], ...WRAPS };
const RICE: Slot = { any: ["basmati-rice"], ...DRY };
/** The protein, cooked with the rub (and a squeeze of lime, if there is one). */
const main = (n: Name, f: Name, lime = "") => cookMain(f(0), n(0), n(2), join([RUB, lime && `a squeeze of the ${lime}`]), n(3), n(4));
/** Peppers and onion softened in the pan. */
const softVeg = (items: string[], where: string): Steps[number] =>
  join(items) ? { text: `Add ${the(items.map((x) => x && `sliced ${x}`))} to ${where} and cook for 5 minutes, until softened and charred at the edges.`, minutes: 5 } : false;
/** "Top with the shredded lettuce, the yoghurt and the sliced avocado." */
const toppings = (xs: (string | false)[]) => (join(xs) ? `top with ${join(xs)}` : "");

const DISHES: Mex[] = [
  {
    key: "fajitas", title: () => "chicken fajitas", summary: "Sizzling spiced chicken with charred peppers and onions, wrapped up with yoghurt, avocado and lime.",
    base: TORTILLAS,
    slots: [opt(["red-pepper"], 100), opt(["red-onion"], 60), opt(["lime"], 15), opt(["greek-yogurt-0"], 40), opt(["avocado"], 50, { min: 0, max: 80 }), opt(["cheddar"], 15, { min: 0, max: 30 })],
    steps: (n, f, m) => [
      main(n, f, m(2)),
      softVeg([m(0), m(1)], `the pan with the ${n(0)}`),
      warmBread(f(1), n(1)),
      { text: `Pile the filling into the ${n(1)}${toppings([m(3) && `the ${m(3)}`, m(4) && `the sliced ${m(4)}`, m(5) && `the grated ${m(5)}`]) ? `, ${toppings([m(3) && `the ${m(3)}`, m(4) && `the sliced ${m(4)}`, m(5) && `the grated ${m(5)}`])}` : ""}${m(2) ? `, squeeze over the rest of the ${m(2)}` : ""} and roll up.` },
    ],
  },
  {
    key: "burritos", title: () => "chicken and bean burritos", summary: "Spiced chicken, beans, peppers and melting cheese rolled tight and toasted in the pan.", minutes: 30,
    base: TORTILLAS,
    slots: [req(["kidney-beans"], 60), opt(["red-pepper"], 80), opt(["red-onion"], 50), req(["cheddar"], 25, { min: 10, max: 40 }), opt(["chopped-tomatoes", "tomatoes"], 80), opt(["greek-yogurt-0"], 40)],
    steps: (n, f, m) => [
      main(n, f),
      softVeg([m(1), m(2)], `the pan with the ${n(0)}`),
      { text: `Stir in the drained ${m(0)}${m(4) ? ` and the ${m(4) === "tomatoes" ? "chopped tomatoes" : m(4)}` : ""} and cook for 3 minutes, until thick, mashing a few of the beans.`, minutes: 3 },
      { text: `Spoon the filling down the middle of the ${n(1)}, scatter over the grated ${m(3)}, fold in the sides and roll up tightly.` },
      { text: `Cook the burritos seam-side down in a dry frying pan for 2 minutes a side, until golden and the cheese has melted.${m(5) ? ` Serve with the ${m(5)}.` : ""}`, minutes: 4 },
    ],
  },
  {
    key: "quesadillas", title: () => "chicken quesadillas", summary: "Crisp, golden tortillas filled with spiced chicken, peppers and gooey melted cheese.",
    base: TORTILLAS,
    slots: [req(["cheddar", "mozzarella"], 30, { min: 15, max: 50 }), opt(["red-pepper"], 60), opt(["sweetcorn"], 40), opt(["spring-onions"], 15), opt(["greek-yogurt-0"], 40), opt(["lime"], 10)],
    steps: (n, f, m) => [
      main(n, f),
      { text: `${m(1) ? `Add the finely sliced ${m(1)} to the pan for the last 3 minutes. ` : ""}Tip into a bowl and mix with ${the([m(2) && `drained ${m(2)}`, m(3) && `sliced ${m(3)}`]) || `a pinch more of the spices`}.`, minutes: m(1) ? 3 : undefined },
      { text: `Scatter half the grated ${m(0)} over half of each of the ${n(1)}, top with the filling and the rest of the ${m(0)}, and fold over.` },
      { text: `Cook in a dry frying pan over a medium heat for 2–3 minutes a side, pressing down, until crisp and the cheese has melted. Cut into wedges${m(4) || m(5) ? ` and serve with ${the([m(4), m(5) && `${m(5)} wedges`])}` : ""}.`, minutes: 6 },
    ],
  },
  {
    key: "enchiladas", title: () => "chicken enchiladas", summary: "Tortillas rolled around spiced chicken and beans, baked in tomato sauce under melted cheese.", minutes: 40, meal: ["dinner"],
    base: TORTILLAS,
    slots: [req(["chopped-tomatoes"], 150), opt(["kidney-beans"], 50), opt(["red-pepper"], 60), opt(["red-onion"], 50), req(["cheddar", "mozzarella"], 30, { min: 15, max: 50 }), opt(["garlic"], 5), opt(["greek-yogurt-0"], 40)],
    steps: (n, f, m) => [
      { text: "Heat the oven to 200°C (180°C fan)." },
      main(n, f),
      softVeg([m(2), m(3)], `the pan with the ${n(0)}`),
      { text: `Stir in ${the([m(1) && `drained ${m(1)}`, m(5) && `crushed ${m(5)}`, `half the ${m(0)}`])} and simmer for 3 minutes. Roll the filling up in the ${n(1)} and lay them seam-side down in an ovenproof dish.`, minutes: 3 },
      { text: `Pour over the rest of the ${m(0)}, scatter with the grated ${m(4)} and bake for 15–20 minutes, until bubbling and golden.${m(6) ? ` Serve with the ${m(6)}.` : ""}`, minutes: 20 },
    ],
  },
  {
    key: "tacos", title: () => "chicken soft tacos", summary: "Smoky chicken in warm tortillas with crunchy lettuce, tomato, a cool yoghurt drizzle and lime.",
    base: TORTILLAS,
    slots: [opt(["lettuce"], 40), opt(["tomatoes"], 60), opt(["red-onion"], 20), opt(["greek-yogurt-0"], 40), opt(["lime"], 15), opt(["avocado"], 50, { min: 0, max: 80 }), opt(["coriander"], 5)],
    steps: (n, f, m, fm) => [
      main(n, f, m(4)),
      { text: `${rawPrep([fm(0), m(0)], [fm(1), m(1)], [fm(2), m(2)], [fm(5), m(5)]) || "Get the toppings ready."}${m(3) && m(4) ? ` Mix the ${m(3)} with a squeeze of the ${m(4)}.` : ""}` },
      warmBread(f(1), n(1)),
      { text: `Fill the ${n(1)} with the ${n(0)}${join([m(0), m(1), m(2), m(5)]) ? `, ${the([m(0), m(1), m(2), m(5)])}` : ""}${m(3) ? `, drizzle with the ${m(3)}` : ""}${m(6) ? ` and scatter over the chopped ${m(6)}` : ""}, and fold.` },
    ],
  },
  {
    key: "nachos", title: () => "loaded chicken nachos", summary: "Homemade baked tortilla chips piled with spiced chicken, beans, melted cheese and fresh salsa.", minutes: 30, meal: ["dinner"],
    base: TORTILLAS,
    slots: [req(["cheddar", "mozzarella"], 30, { min: 15, max: 50 }), opt(["kidney-beans"], 50), opt(["tomatoes"], 60), opt(["red-onion"], 20), opt(["avocado"], 50, { min: 0, max: 80 }), opt(["greek-yogurt-0"], 40), opt(["lime"], 10)],
    steps: (n, f, m, fm) => [
      { text: `Heat the oven to 200°C (180°C fan). Cut the ${n(1)} into triangles, spread on a baking tray${n(2) ? ` and brush with a little of the ${n(2)}` : ""}, and bake for 6–8 minutes, until crisp.`, minutes: 8 },
      meanwhile(main(n, f)),
      { text: `${m(1) ? `Stir the drained ${m(1)} into the pan. ` : ""}Pile the ${n(0)} over the chips, scatter with the grated ${m(0)} and bake for 5 minutes more, until melted.`, minutes: 5 },
      { text: `${rawPrep([fm(2), m(2)], [fm(3), m(3)], [fm(4), m(4)]) ? `${rawPrep([fm(2), m(2)], [fm(3), m(3)], [fm(4), m(4)])} ` : ""}${sentence([toppings([m(2) && `the ${m(2)}`, m(3) && `the ${m(3)}`, m(4) && `the ${m(4)}`, m(5) && `spoonfuls of the ${m(5)}`]), m(6) && `squeeze over the ${m(6)}`]) || "Serve straight away."}` },
    ],
  },
  {
    key: "burrito-bowl", title: () => "chicken burrito bowl", summary: "Everything you love in a burrito without the wrap: spiced chicken, rice, beans, corn and fresh toppings.",
    base: RICE,
    slots: [opt(["kidney-beans"], 60), opt(["sweetcorn"], 50), opt(["lettuce"], 40), opt(["tomatoes"], 60), opt(["avocado"], 50, { min: 0, max: 80 }), opt(["lime"], 15), opt(["greek-yogurt-0"], 40), opt(["cheddar"], 15, { min: 0, max: 30 })],
    steps: (n, f, m, fm) => [
      cookStarch(f(1), n(1), n(3)),
      meanwhile(main(n, f, m(5))),
      m(0) || m(1) ? { text: `Warm ${the([m(0) && `drained ${m(0)}`, m(1) && `drained ${m(1)}`])} in the pan with the ${n(0)} for 2 minutes.`, minutes: 2 } : false,
      { text: `${rawPrep([fm(2), m(2)], [fm(3), m(3)], [fm(4), m(4)]) ? `${rawPrep([fm(2), m(2)], [fm(3), m(3)], [fm(4), m(4)])} ` : ""}Spoon the ${n(1)} into bowls and top with the ${n(0)}${join([m(0), m(1), m(2), m(3), m(4)]) ? `, ${the([m(0), m(1), m(2), m(3), m(4)])}` : ""}${m(6) ? `, the ${m(6)}` : ""}${m(7) ? ` and the grated ${m(7)}` : ""}.${m(5) ? ` Squeeze over the rest of the ${m(5)}.` : ""}` },
    ],
  },
  {
    key: "turkey-tacos", title: () => "turkey mince tacos", summary: "Spiced turkey mince in warm tortillas with lettuce, tomato and a squeeze of lime: a family Friday night.", protein: MINCE_T,
    base: TORTILLAS,
    slots: [opt(["red-onion"], 50), opt(["chopped-tomatoes"], 80), opt(["lettuce"], 40), opt(["tomatoes"], 60), opt(["cheddar"], 15, { min: 0, max: 30 }), opt(["greek-yogurt-0"], 40), opt(["lime"], 10)],
    steps: (n, f, m, fm) => [
      main(n, f),
      m(0) || m(1) ? { text: `Add ${the([m(0) && `finely chopped ${m(0)}`, m(1)])} and simmer for 5 minutes, until thick.`, minutes: 5 } : false,
      warmBread(f(1), n(1)),
      { text: `${rawPrep([fm(2), m(2)], [fm(3), m(3)]) ? `${rawPrep([fm(2), m(2)], [fm(3), m(3)])} ` : ""}Fill the ${n(1)} with the ${n(0)}${join([m(2), m(3), m(4) && `grated ${m(4)}`, m(5)]) ? `, ${the([m(2), m(3), m(4) && `grated ${m(4)}`, m(5)])}` : ""}${m(6) ? ` and a squeeze of the ${m(6)}` : ""}.` },
    ],
  },
  {
    key: "cod-tacos", title: () => "spiced cod tacos with lime yoghurt", summary: "Flaky spiced cod in warm tortillas with crunchy lettuce and a zingy lime yoghurt.", protein: { any: ["cod"], grams: 140, min: 100, max: 220 },
    base: TORTILLAS,
    slots: [req(["greek-yogurt-0"], 40), req(["lime"], 15), opt(["lettuce", "cucumber"], 40), opt(["red-onion"], 20), opt(["avocado"], 50, { min: 0, max: 80 })],
    steps: (n, f, m, fm) => [
      { text: `Mix the ${m(0)} with the juice of half the ${m(1)} and a pinch of ${n(3) || "the spices"}. ${rawPrep([fm(2), m(2)], [fm(3), m(3)], [fm(4), m(4)])}`.trim() },
      cookMain(f(0), n(0), n(2), RUB, n(3), n(4)),
      warmBread(f(1), n(1)),
      { text: `Break the ${n(0)} into large flakes and fill the ${n(1)} with it${join([m(2), m(3), m(4)]) ? `, ${the([m(2), m(3), m(4)])}` : ""} and the lime yoghurt. Serve with the rest of the ${m(1)} in wedges.` },
    ],
  },
  {
    key: "bean-burritos", title: () => "smoky bean and cheese burritos", summary: "Spiced, smashed kidney beans with peppers, sweetcorn and cheese, rolled and toasted until golden.", protein: BEANS,
    base: TORTILLAS,
    slots: [req(["cheddar"], 30, { min: 15, max: 50 }), opt(["red-pepper"], 80), opt(["red-onion"], 50), opt(["sweetcorn"], 40), opt(["chopped-tomatoes"], 80), opt(["greek-yogurt-0"], 40)],
    steps: (n, f, m) => [
      softVeg([m(1), m(2)], `a frying pan ${inFat(n(2))}`.replace(" in the", " with the")),
      cookMain(f(0), n(0), m(1) || m(2) ? "" : n(2), RUB, n(3), n(4)),
      m(3) || m(4) ? { text: `Stir in ${the([m(3) && `drained ${m(3)}`, m(4)])} and simmer for 3 minutes, until thick.`, minutes: 3 } : false,
      { text: `Spoon the filling down the middle of the ${n(1)}, scatter over the grated ${m(0)}, fold in the sides and roll up tightly.` },
      { text: `Cook seam-side down in a dry frying pan for 2 minutes a side, until golden and melted.${m(5) ? ` Serve with the ${m(5)}.` : ""}`, minutes: 4 },
    ],
  },
  {
    key: "bean-quesadillas", title: (n, m) => `bean${m(1) ? " and sweetcorn" : ""} quesadillas`, summary: "Crisp tortillas with spiced crushed beans, sweetcorn and melted cheese. Ready in 15 minutes.", protein: BEANS,
    base: TORTILLAS, minutes: 20,
    slots: [req(["cheddar", "mozzarella"], 30, { min: 15, max: 50 }), opt(["sweetcorn"], 40), opt(["spring-onions"], 15), opt(["greek-yogurt-0"], 40), opt(["lime"], 10)],
    steps: (n, f, m) => [
      cookMain(f(0), n(0), n(2), RUB, n(3), n(4)),
      { text: `Mix in ${the([m(1) && `drained ${m(1)}`, m(2) && `sliced ${m(2)}`]) || "a squeeze of water"}, then spread over half of each of the ${n(1)}, scatter with the grated ${m(0)} and fold over.` },
      { text: `Cook in a dry frying pan over a medium heat for 2–3 minutes a side, pressing down, until crisp and melted. Cut into wedges${m(3) || m(4) ? ` and serve with ${the([m(3), m(4) && `${m(4)} wedges`])}` : ""}.`, minutes: 6 },
    ],
  },
  {
    key: "salad-bowl", title: () => "Mexican-style chicken salad bowl", summary: "Smoky chicken over crisp lettuce with avocado, corn, tomato and a lime dressing: no wrap, all flavour.",
    base: { any: ["lettuce"], grams: 80, min: 40, max: 150 },
    slots: [opt(["avocado"], 60, { min: 0, max: 100 }), opt(["sweetcorn"], 40), opt(["tomatoes"], 60), opt(["kidney-beans"], 40), req(["lime"], 15), opt(["cheddar", "feta"], 15, { min: 0, max: 30 }), opt(["red-onion"], 20)],
    steps: (n, f, m, fm) => [
      main(n, f, m(4)),
      { text: `${rawPrep([f(1), n(1)], [fm(0), m(0)], [fm(2), m(2)], [fm(6), m(6)])} Whisk the rest of the ${m(4)} juice with ${n(2) ? `a little of the ${n(2)} and ` : ""}a pinch of ${n(3) || "black pepper"}.` },
      { text: `Pile the ${n(1)} into bowls with ${the([m(0), m(1) && `drained ${m(1)}`, m(2), m(3) && `drained ${m(3)}`, m(6)]) || "the dressing"}, top with the ${n(0)}${m(5) ? ` and the ${m(5) === "feta" ? "crumbled" : "grated"} ${m(5)}` : ""}, and spoon over the dressing.` },
    ],
  },
];

export const MEXICAN_TEMPLATES: Template[] = family("mex", DISHES, mex);
