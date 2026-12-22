/**
 * One-pot rice: the protein browned, onion and spices softened in the same
 * pan, then the rice simmered in stock with the lid on so it soaks up all the
 * flavour. Rest it covered, then fork through the fresh things.
 */
import {
  brownMince, family, inFat, join, oil, PEPPER, SALT, season, sentence, shift, the,
  type Cuisine, type Name, type Slot, type Steps, type Template,
} from "./kit";

const opt = (any: string[], grams: number, extra: Partial<Slot> = {}): Slot => ({ any, grams, optional: true, ...extra });
const req = (any: string[], grams: number, extra: Partial<Slot> = {}): Slot => ({ any, grams, ...extra });
const CHICKEN: Slot = { any: ["chicken-thigh", "chicken-breast"], grams: 150, min: 100, max: 230 };
const RICE: Slot = { any: ["basmati-rice"], grams: 75, min: 40, max: 130 };

interface Pot {
  key: string;
  title: (n: Name, m: Name) => string;
  summary: string;
  cuisine: Cuisine;
  protein?: Slot;
  /** Softened before the rice goes in: m(0)…m(soft.length - 1). */
  soft: Slot[];
  /** The rest: spices, tomatoes, beans, finishing things. */
  extra: Slot[];
  /** Spice clause, "the spices (…)", or "" (from m). */
  spice: (m: Name) => string;
  /** Stirred in with the rice and liquid. */
  inPot: (m: Name) => string;
  /** The liquid, if not plain water: "the coconut milk made up with water". */
  liquid?: (m: Name) => string;
  /** Forked through once it has rested. */
  stir?: (m: Name) => string;
  /** Last sentence: garnish or a squeeze of something. */
  finish?: (m: Name) => string;
  stock?: number; // m-index of the stock cube slot
  /** Laid on the rice for the last 5 minutes to steam: "the broccoli florets". */
  top?: (m: Name) => string;
}

const B = 5;

/** How the protein starts: browned now, cooked through in the rice. */
function start(id: string, name: string, fat: string, salt: string, pepper: string, rub: string): Steps[number] {
  const s = season(salt, pepper);
  if (id === "chicken-breast" || id === "chicken-thigh")
    return { text: `Cut the ${name} into bite-sized pieces, ${rub ? `toss with ${rub} and ` : ""}${s}. Brown ${inFat(fat)} in a wide pan with a lid over a medium-high heat for 4 minutes; it finishes cooking in the rice.`, minutes: 4 };
  if (id === "turkey-mince" || id === "beef-mince-5" || id === "beef-mince-10")
    return { text: `Brown the ${name} ${inFat(fat)} in a wide pan with a lid over a high heat for 6–8 minutes, breaking it up, until no pink is left, and ${s}.`, minutes: 8 };
  if (id === "prawns") return { text: `Pat the ${name} dry and ${s}; they go in at the end.` };
  return false;
}

function pot(p: Pot): Omit<Template, "id"> & { key: string } {
  return {
    key: p.key,
    title: (n) => p.title(n, shift(n, B)),
    summary: p.summary,
    minutes: 40,
    meal: ["lunch", "dinner"],
    cuisine: p.cuisine,
    slots: [p.protein ?? CHICKEN, RICE, oil(10, 25), SALT, PEPPER, ...p.soft, ...p.extra],
    steps: (n, f) => {
      const m = shift(n, B);
      const fm = shift(f, B);
      const chicken = f(0).startsWith("chicken");
      const browned = chicken || f(0).endsWith("mince");
      const pulse = f(0) === "chickpeas" || f(0) === "kidney-beans";
      const prawns = f(0) === "prawns";
      const spice = p.spice(m);
      const spices = spice.match(/^the spices \([^)]*\)/) ? "the spices" : "";
      const halfRub = chicken && spices;
      const soft = p.soft.map((_, j) => m(j) && `${fm(j) === "carrots" ? "finely diced" : fm(j) === "spring-onions" ? "sliced" : "diced"} ${m(j)}`);
      const inPot = p.inPot(m);
      const liquid = p.liquid?.(m);
      const stock = p.stock != null && m(p.stock);
      const water = `${liquid ? `${liquid} made up with water to twice the rice's volume` : "twice the rice's volume of water"}${stock ? `, with the ${stock} crumbled in` : ""}`;
      const done = chicken ? `, until the rice is tender and the ${n(0)} ${/s$/.test(n(0)) ? "are" : "is"} cooked through with no pink` : prawns ? ", until the rice is almost tender" : ", until the rice is tender";
      const spiceIn = spice ? (halfRub ? spice.replace(/^the spices/, "the rest of the spices") : spice) : "";
      const softText = join(soft)
        ? browned
          ? `Add ${the(soft)} to the pan and soften for 5 minutes`
          : `Soften ${the(soft)} ${inFat(n(2))} in a wide pan with a lid over a medium heat for 5 minutes`
        : "";
      return [
        start(f(0), n(0), n(2), n(3), n(4), halfRub ? "half the spices" : ""),
        softText || spiceIn
          ? {
              text: softText
                ? `${softText}${spiceIn ? `, then stir in ${spiceIn} for 1 minute` : ""}.`
                : browned ? `Lower the heat and stir in ${spiceIn} for 1 minute.` : `Warm ${spiceIn} ${inFat(n(2))} in a wide pan with a lid for 1 minute.`,
              minutes: softText ? 6 : 1,
            }
          : false,
        { text: `Stir in the rinsed ${n(1)}${pulse ? `, the drained ${n(0)}` : ""}${inPot ? `, ${inPot}` : ""} and ${water}. Bring to the boil, cover and simmer gently for 12 minutes${p.top?.(m) ? `, laying ${p.top(m)} on top for the last 5 minutes` : ""}${done}.`, minutes: 13 },
        prawns ? { text: `Push the ${n(0)} into the rice, cover again and cook for 3 minutes more, until the ${n(0)} are pink all over and the rice is tender.`, minutes: 3 } : false,
        { text: `Take off the heat and leave, covered, for 5 minutes.${p.stir?.(m) ? ` Fork through ${p.stir(m)}.` : ""} Taste and ${browned && n(3) ? `season with more ${n(3)} if needed` : season(n(3), n(4))}.${p.finish?.(m) ? ` ${p.finish(m)}` : ""}`, minutes: 5 },
      ];
    },
  };
}

const POTS: Pot[] = [
  {
    key: "biryani", title: () => "chicken biryani-style rice", summary: "Fragrant spiced rice with chicken, onions and peas, finished with cashews and coriander. A weeknight biryani.", cuisine: "Indian-style",
    soft: [req(["red-onion"], 80)],
    extra: [req(["spices"], 4), opt(["garlic"], 5), opt(["ginger"], 5), opt(["peas"], 50), opt(["stock-cube"], 5), opt(["greek-yogurt-0"], 50), opt(["cashews"], 15, { min: 0, max: 25 }), opt(["coriander"], 5)], stock: 5,
    spice: (m) => `the spices (garam masala, ground cumin and turmeric)${m(2) || m(3) ? ` with ${the([m(2) && `crushed ${m(2)}`, m(3) && `grated ${m(3)}`])}` : ""}`,
    inPot: (m) => (m(4) ? `the ${m(4)}` : ""),
    finish: (m) => sentence([(m(7) || m(8)) && `scatter over ${the([m(7) && `toasted ${m(7)}`, m(8) && `chopped ${m(8)}`])}`, m(6) && `serve with the ${m(6)} on the side`]),
  },
  {
    key: "pilau", title: (n, m) => `chicken pilau${m(4) || m(1) ? ` with ${join([m(4), m(1)])}` : ""}`, summary: "Buttery-tasting spiced rice with chicken, peas and carrots: a one-pan family dinner.", cuisine: "Indian-style",
    soft: [opt(["red-onion"], 60), opt(["carrots"], 50)],
    extra: [req(["spices"], 3), opt(["peas"], 50), opt(["stock-cube"], 5), opt(["butter"], 5, { min: 0, max: 10 }), opt(["coriander"], 5)], stock: 4,
    spice: () => "the spices (ground cumin, turmeric and a pinch of cinnamon)",
    inPot: (m) => (m(3) ? `the ${m(3)}` : ""),
    stir: (m) => (m(5) ? `the ${m(5)}` : ""),
    finish: (m) => (m(6) ? `Scatter over the chopped ${m(6)}.` : ""),
  },
  {
    key: "paella", title: () => "chicken paella-style rice", summary: "Smoky paprika, peppers and tomato with chicken and peas: a speedy Spanish-style rice for midweek.", cuisine: "Spanish-style",
    soft: [opt(["red-onion"], 60), opt(["red-pepper"], 80)],
    extra: [req(["spices"], 3), opt(["garlic"], 5), opt(["chopped-tomatoes"], 100), opt(["peas"], 50), req(["stock-cube"], 5), opt(["lemon"], 20)], stock: 6,
    spice: (m) => `the spices (smoked paprika and turmeric)${m(3) ? ` and the crushed ${m(3)}` : ""}`,
    inPot: (m) => join([m(4) && `the ${m(4)}`, m(5) && `the ${m(5)}`]),
    finish: (m) => (m(7) ? `Serve with the ${m(7)} cut into wedges.` : ""),
  },
  {
    key: "jambalaya", title: () => "chicken jambalaya-style rice", summary: "Cajun-spiced rice with chicken, peppers and tomatoes: a Louisiana-style one-pot.", cuisine: "American-style",
    soft: [opt(["red-onion"], 60), opt(["red-pepper"], 80)],
    extra: [req(["spices"], 3), opt(["garlic"], 5), req(["chopped-tomatoes"], 120), req(["stock-cube"], 5), opt(["spring-onions"], 15)], stock: 5,
    spice: (m) => `the spices (smoked paprika, dried oregano and a pinch of cayenne)${m(3) ? ` and the crushed ${m(3)}` : ""}`,
    inPot: (m) => `the ${m(4)}`,
    finish: (m) => (m(6) ? `Scatter over the sliced ${m(6)}.` : ""),
  },
  {
    key: "mexican", title: () => "Mexican-style one-pot chicken and rice", summary: "Smoky spiced rice with chicken, peppers, beans and sweetcorn, topped with melting cheese.", cuisine: "Mexican-style",
    soft: [opt(["red-onion"], 60), opt(["red-pepper"], 80)],
    extra: [req(["spices"], 3), opt(["chopped-tomatoes"], 100), opt(["kidney-beans"], 60), opt(["sweetcorn"], 50), opt(["stock-cube"], 5), opt(["cheddar"], 20, { min: 0, max: 40 }), opt(["lime"], 15)], stock: 6,
    spice: () => "the spices (ground cumin, smoked paprika and chilli powder)",
    inPot: (m) => join([m(3) && `the ${m(3)}`, m(4) && `the drained ${m(4)}`, m(5) && `the ${m(5)}`]),
    finish: (m) => sentence([m(7) && `scatter over the grated ${m(7)} and let it melt`, m(8) && `serve with the ${m(8)} cut into wedges`]),
  },
  {
    key: "jerk-rice-peas", title: () => "jerk chicken with rice and peas", summary: "Jerk-spiced chicken cooked into coconut rice with kidney beans: the Caribbean classic, one pan.", cuisine: "Caribbean-style",
    soft: [opt(["red-onion", "spring-onions"], 50, { by: { "spring-onions": { grams: 20 } } })],
    extra: [req(["spices"], 3), opt(["garlic"], 5), req(["kidney-beans"], 70), opt(["coconut-milk-light"], 80), opt(["stock-cube"], 5), opt(["lime"], 15)], stock: 5,
    spice: (m) => `the spices (allspice, dried thyme and a pinch of cayenne)${m(2) ? ` and the crushed ${m(2)}` : ""}`,
    inPot: (m) => `the drained ${m(3)}`,
    liquid: (m) => (m(4) ? `the ${m(4)}` : ""),
    finish: (m) => (m(6) ? `Serve with the ${m(6)} cut into wedges.` : ""),
  },
  {
    key: "cheesy-broccoli", title: () => "cheesy chicken and broccoli rice", summary: "Creamy, cheesy rice with chicken and broccoli: proper comfort food from one pan.", cuisine: "British",
    soft: [opt(["red-onion"], 50)],
    extra: [req(["broccoli"], 100), req(["cheddar"], 30, { min: 15, max: 50 }), opt(["stock-cube"], 5), opt(["garlic"], 5)], stock: 3,
    spice: (m) => (m(4) ? `the crushed ${m(4)}` : ""),
    inPot: () => "",
    top: (m) => `the ${m(1)}, cut into small florets,`,
    stir: (m) => `the grated ${m(2)} until melted`,
  },
  {
    key: "greek-lemon", title: () => "Greek lemon chicken and rice", summary: "Lemony, herby rice with chicken, spinach and crumbled feta: bright and comforting.", cuisine: "Greek-style",
    soft: [opt(["red-onion"], 50)],
    extra: [req(["lemon"], 30), req(["spices"], 1), opt(["garlic"], 5), opt(["stock-cube"], 5), opt(["spinach"], 50), opt(["feta"], 25, { min: 0, max: 40 })], stock: 4,
    spice: (m) => `the spices (dried oregano)${m(3) ? ` and the crushed ${m(3)}` : ""}`,
    inPot: (m) => `the zest and juice of the ${m(1)}`,
    stir: (m) => (m(5) ? `the ${m(5)} until it wilts` : ""),
    finish: (m) => (m(6) ? `Crumble over the ${m(6)}.` : ""),
  },
  {
    key: "chickpea-pilau", title: (n, m) => `chickpea${m(4) ? " and spinach" : ""} pilau`, summary: "Spiced rice with chickpeas and spinach, finished with yoghurt: a cheap and filling meat-free dinner.", cuisine: "Indian-style",
    protein: { any: ["chickpeas"], grams: 120, min: 80, max: 200 },
    soft: [opt(["red-onion"], 60)],
    extra: [req(["spices"], 3), opt(["garlic"], 5), opt(["stock-cube"], 5), opt(["spinach"], 60), opt(["greek-yogurt-0"], 60), opt(["coriander"], 5)], stock: 3,
    spice: (m) => `the spices (ground cumin, turmeric and garam masala)${m(2) ? ` and the crushed ${m(2)}` : ""}`,
    inPot: () => "",
    stir: (m) => (m(4) ? `the ${m(4)} until it wilts` : ""),
    finish: (m) => sentence([m(5) && `serve with the ${m(5)}`, m(6) && `the chopped ${m(6)} on top`]),
  },
  {
    key: "bean-rice", title: () => "Mexican-style bean and rice pot", summary: "Smoky beans, tomatoes and sweetcorn cooked into the rice, topped with cheese and lime.", cuisine: "Mexican-style",
    protein: { any: ["kidney-beans"], grams: 120, min: 80, max: 200 },
    soft: [opt(["red-onion"], 60), opt(["red-pepper"], 80)],
    extra: [req(["spices"], 3), opt(["chopped-tomatoes"], 100), opt(["sweetcorn"], 50), opt(["stock-cube"], 5), req(["cheddar"], 25, { min: 15, max: 50 }), opt(["lime"], 15), opt(["avocado"], 50, { min: 0, max: 80 })], stock: 5,
    spice: () => "the spices (ground cumin, smoked paprika and chilli powder)",
    inPot: (m) => join([m(3) && `the ${m(3)}`, m(4) && `the ${m(4)}`]),
    finish: (m) => sentence([`scatter over the grated ${m(6)}`, m(8) && `top with the sliced ${m(8)}`, m(7) && `serve with the ${m(7)} cut into wedges`]),
  },
  {
    key: "prawn-paella", title: () => "prawn and pea paella-style rice", summary: "Smoky saffron-yellow rice with peppers, peas and juicy prawns, finished with lemon.", cuisine: "Spanish-style",
    protein: { any: ["prawns"], grams: 150, min: 100, max: 220 },
    soft: [opt(["red-onion"], 60), opt(["red-pepper"], 80)],
    extra: [req(["spices"], 3), opt(["garlic"], 5), opt(["peas"], 50), req(["stock-cube"], 5), opt(["lemon"], 20)], stock: 5,
    spice: (m) => `the spices (smoked paprika and turmeric)${m(3) ? ` and the crushed ${m(3)}` : ""}`,
    inPot: (m) => (m(4) ? `the ${m(4)}` : ""),
    finish: (m) => (m(6) ? `Serve with the ${m(6)} cut into wedges.` : ""),
  },
  {
    key: "turkey-burrito", title: () => "turkey burrito rice pot", summary: "Spiced turkey mince, beans and rice cooked together, topped with cheese: a burrito in a bowl.", cuisine: "Mexican-style",
    protein: { any: ["turkey-mince"], grams: 150, min: 100, max: 230 },
    soft: [opt(["red-onion"], 60), opt(["red-pepper"], 80)],
    extra: [req(["spices"], 3), opt(["chopped-tomatoes"], 100), opt(["kidney-beans"], 60), opt(["sweetcorn"], 50), opt(["stock-cube"], 5), opt(["cheddar"], 20, { min: 0, max: 40 }), opt(["lime"], 15)], stock: 6,
    spice: () => "the spices (ground cumin, smoked paprika and chilli powder)",
    inPot: (m) => join([m(3) && `the ${m(3)}`, m(4) && `the drained ${m(4)}`, m(5) && `the ${m(5)}`]),
    finish: (m) => sentence([m(7) && `scatter over the grated ${m(7)} and let it melt`, m(8) && `serve with the ${m(8)} cut into wedges`]),
  },
];

export const RICE_TEMPLATES: Template[] = family("rice", POTS, pot);
