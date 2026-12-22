/**
 * Flavour-led families: rice bowls, traybakes, wraps, salads and skewers. Each
 * profile in flavours.ts makes its own dish in each family it suits.
 */
import { profiles, type Profile } from "./flavours";
import {
  cap, coat, cookStarch, DRY, family, grainWord, join, meanwhile, noun, oil, PEPPER, PITTA, pieces, prep, rawPrep, roastOf, SALT, shift,
  stirFryVeg, the, warmBread, WRAPS, type Slot, type Template,
} from "./kit";

const CHICKEN = ["chicken-thigh", "chicken-breast"];
const BREAST_FIRST = ["chicken-breast", "chicken-thigh"];
const PROTEIN: Slot["by"] = { tofu: { grams: 150, min: 100, max: 250 }, prawns: { grams: 150, min: 100, max: 220 }, salmon: { grams: 140, min: 100, max: 200 } };
const VEG_STIR = ["broccoli", "red-pepper", "green-beans", "carrots", "courgette", "mushrooms"];
const ASIAN = ["basmati-rice", "quinoa"];
const MED = ["couscous", "basmati-rice", "quinoa"];

const lead = (id: string) => (id === "tofu" ? "Crisp tofu" : id === "prawns" ? "Juicy prawns" : id === "salmon" ? "Seared salmon" : "Golden chicken");

// ---------------------------------------------------------------------------
// Rice bowls: pan-fried pieces, a grain, stir-fried veg, a glaze or sauce

function riceBowl(fam: string, pr: Profile, proteins: string[], grains: string[]) {
  const B = 6;
  return family(fam, [pr], (p): Omit<Template, "id"> & { key: string } => ({
    key: `${p.key}${proteins[0].startsWith("chicken") ? "" : `-${noun(proteins[0])}`}`,
    title: (n, f) => `${p.dish(noun(f(0)), shift(n, B))} ${grainWord(f(1))} bowl`,
    summary: `${lead(proteins[0])} with ${p.taste}, over ${grainWord(grains[0])} with quick stir-fried veg.`,
    minutes: 30,
    meal: ["lunch", "dinner"],
    cuisine: p.cuisine,
    slots: [
      { any: proteins, grams: 160, min: 100, max: 250, by: PROTEIN },
      { any: grains, ...DRY },
      { any: VEG_STIR, grams: 100, optional: true },
      oil(10, 25),
      SALT,
      PEPPER,
      ...p.slots,
    ],
    steps: (n, f) => {
      const m = shift(n, B);
      return [
        cookStarch(f(1), n(1), n(4)),
        meanwhile(pieces(f(0), n(0), n(3), coat(p.rub(m), n(4), n(5)))),
        stirFryVeg([[f(2), n(2)]], `the pan with the ${n(0)}`),
        p.glaze?.(m, n(0)) ?? false,
        { text: `Spoon the ${n(1)} into a bowl and top with ${the([n(0), n(2)])}.${p.sauce?.(m) ? ` ${p.sauce(m)}` : ""}` },
      ];
    },
  }));
}

export const RICE_BOWLS: Template[] = [
  ...profiles("teriyaki", "honey-garlic", "sweet-chilli", "korean", "satay", "salt-pepper", "sweet-sour", "bbq", "garlic-butter").flatMap((p) => riceBowl("rice-bowl", p, CHICKEN, ASIAN)),
  ...profiles("cajun", "piri-piri", "lemon-herb", "tikka", "shawarma", "souvlaki", "moroccan", "lemon-pepper").flatMap((p) => riceBowl("rice-bowl", p, CHICKEN, MED)),
  ...profiles("teriyaki", "sweet-chilli", "korean", "satay", "salt-pepper").flatMap((p) => riceBowl("rice-bowl", p, ["tofu"], ASIAN)),
  ...profiles("honey-garlic").flatMap((p) => riceBowl("rice-bowl", p, ["prawns"], ASIAN)),
  ...profiles("teriyaki").flatMap((p) => riceBowl("rice-bowl", p, ["salmon"], ASIAN)),
];

// ---------------------------------------------------------------------------
// Traybakes: potatoes in first, the chicken and quick veg on top

const ROAST_VEG = ["red-pepper", "courgette", "broccoli", "green-beans", "tomatoes", "cauliflower"];
const POTATO_MIN: Record<string, number> = { potatoes: 35, "sweet-potato": 30, "butternut-squash": 30 };
const CUT_ROAST: Record<string, string> = { potatoes: "wedges", "sweet-potato": "wedges", "butternut-squash": "3 cm chunks" };

function traybake(pr: Profile, starch: string[]) {
  const B = 7;
  return family("traybake", [pr], (p): Omit<Template, "id"> & { key: string } => ({
    key: p.key,
    title: (n, f) => `${p.dish(noun(f(0)), shift(n, B))} and ${n(1)} traybake`,
    summary: `One tray: ${starch[0] === "sweet-potato" ? "sweet potato" : "potato"} wedges roasted first, then chicken with ${p.taste} and veg on top.`,
    minutes: 45,
    meal: ["dinner"],
    cuisine: p.cuisine,
    slots: [
      { any: CHICKEN, grams: 180, min: 110, max: 250 },
      { any: starch, grams: 250, min: 150, max: 400, by: { "butternut-squash": { grams: 250, min: 150, max: 300 } } },
      { any: ROAST_VEG, grams: 120, optional: true },
      { any: ["red-onion"], grams: 75, optional: true },
      oil(12, 25),
      SALT,
      PEPPER,
      ...p.slots,
    ],
    steps: (n, f) => {
      const m = shift(n, B);
      const total = POTATO_MIN[f(1)];
      const r = roastOf(f(0));
      const first = total - r.minutes;
      const rub = p.rub(m);
      return [
        { text: "Heat the oven to 220°C (200°C fan)." },
        {
          text: `Cut the ${n(1)} into ${CUT_ROAST[f(1)]}${n(3) ? ` and the ${n(3)} into thin wedges` : ""}, toss on a large roasting tray with ${n(4) ? "half the oil and " : ""}a pinch of salt, and roast for ${total} minutes in all.`,
          minutes: first,
        },
        {
          text: `${prep([f(2), n(2)]) ? `${prep([f(2), n(2)])} ` : ""}Toss the ${n(0)} with ${join([rub, n(4) && "the rest of the oil"]) || "a little water"}, and ${n(6) ? "season with salt and black pepper" : "season with salt"}.`,
        },
        {
          text: `After ${first} minutes, add the ${n(0)}${n(2) ? ` and the ${n(2)}` : ""} to the tray and roast for the last ${r.minutes} minutes, ${r.cue(n(0))}.`,
          minutes: r.minutes,
        },
        { text: `Rest for 3 minutes before serving.${p.sauce?.(m) ? ` ${p.sauce(m)}` : ""}`, minutes: 3 },
      ];
    },
  }));
}

export const TRAYBAKES: Template[] = [
  ...profiles("lemon-herb", "piri-piri", "cajun", "bbq", "souvlaki", "tandoori", "garlic-butter", "pesto", "lemon-pepper").flatMap((p) => traybake(p, ["potatoes", "sweet-potato"])),
  ...profiles("jerk", "shawarma").flatMap((p) => traybake(p, ["sweet-potato", "potatoes"])),
  ...profiles("moroccan").flatMap((p) => traybake(p, ["butternut-squash", "sweet-potato", "potatoes"])),
];

// ---------------------------------------------------------------------------
// Wraps and pittas: spiced chicken, crisp salad, a sauce

const LEAVES = ["lettuce", "spinach"];
const SALAD = ["tomatoes", "cucumber", "red-pepper", "carrots"];

function wrap(pr: Profile, carrier: string[]) {
  const B = 7;
  return family("wrap", [pr], (p): Omit<Template, "id"> & { key: string } => ({
    key: p.key,
    title: (n, f) => `${p.dish(noun(f(0)), shift(n, B))} ${f(1) === "pitta" ? "pittas" : "wraps"}`,
    summary: `Hot chicken with ${p.taste}, crisp salad and a warm ${carrier[0] === "pitta" ? "pitta" : "wrap"}. Ready in 20 minutes.`,
    minutes: 20,
    meal: ["lunch", "dinner"],
    cuisine: p.cuisine,
    slots: [
      { any: BREAST_FIRST, grams: 150, min: 100, max: 220 },
      { any: carrier, ...WRAPS, by: { pitta: PITTA } },
      { any: LEAVES, grams: 40, optional: true },
      { any: SALAD, grams: 60, optional: true },
      oil(8, 20),
      SALT,
      PEPPER,
      ...p.slots,
    ],
    steps: (n, f) => {
      const m = shift(n, B);
      const raw = rawPrep([f(2), n(2)], [f(3), n(3)]);
      return [
        pieces(f(0), n(0), n(4), coat(p.rub(m), n(5), n(6))),
        p.glaze?.(m, n(0)) ?? false,
        { ...warmBread(f(1), n(1)), text: `${raw ? `${raw} ` : ""}${warmBread(f(1), n(1)).text}` },
        { text: `Fill with ${the([n(2), n(3), n(0)])}.${p.sauce?.(m) ? ` ${p.sauce(m)}` : ""} ${f(1) === "pitta" ? "Eat straight away." : "Fold in the ends and roll up tightly."}` },
      ];
    },
  }));
}

export const WRAPS_: Template[] = [
  ...profiles("caesar").flatMap((p) => wrap({ ...p, key: "caesar" }, ["tortilla-wraps", "pitta"])),
  ...profiles("piri-piri", "tikka", "sweet-chilli", "cajun", "jerk", "satay").flatMap((p) => wrap(p, ["tortilla-wraps", "pitta"])),
  ...profiles("shawarma", "souvlaki").flatMap((p) => wrap(p, ["pitta", "tortilla-wraps"])),
];

// ---------------------------------------------------------------------------
// Salads: leaves, crunch, warm chicken, a dressing

function salad(pr: Profile, extra: Slot, extraStep: (n: string, f: string) => string, key = pr.key) {
  const B = 8;
  return family("salad", [pr], (p): Omit<Template, "id"> & { key: string } => ({
    key,
    title: (n) => `${p.dish("chicken", shift(n, B))} salad`,
    summary: `A big, crunchy salad with warm chicken and ${p.taste}.`,
    minutes: 20,
    meal: ["lunch", "dinner"],
    cuisine: p.cuisine,
    slots: [
      { any: BREAST_FIRST, grams: 150, min: 100, max: 250 },
      { any: LEAVES, grams: 80 },
      { any: SALAD, grams: 80, optional: true },
      extra,
      oil(10, 25),
      SALT,
      PEPPER,
      { any: ["lemon", "lime"], grams: 15, optional: true },
      ...p.slots,
    ],
    steps: (n, f) => {
      const m = shift(n, B);
      const side = extraStep(n(3), f(3));
      return [
        pieces(f(0), n(0), n(4), coat(p.rub(m), n(5), n(6))),
        p.glaze?.(m, n(0)) ?? false,
        { text: `${rawPrep([f(1), n(1)], [f(2), n(2)]) || "Wash and dry the leaves."} Toss ${the([n(1), n(2)])} with a pinch of salt${n(7) ? ` and a squeeze of ${n(7)}` : ""}.` },
        side ? { text: side, minutes: /toast|fry/i.test(side) ? 4 : undefined } : false,
        { text: `Pile the ${n(0)} on top${n(3) ? ` with the ${n(3)}` : ""}.${p.sauce?.(m) ? ` ${p.sauce(m)}` : ""}` },
      ];
    },
  }));
}

export const SALADS: Template[] = [
  ...salad(
    { ...profiles("caesar")[0] },
    { any: ["wholemeal-bread", "white-bread"], grams: 40, min: 40, max: 80, step: 40, optional: true },
    (n) => (n ? `Cut the ${n} into cubes and toast in a dry frying pan for 3–4 minutes, until crisp, for croutons.` : ""),
  ),
  ...salad({ ...profiles("souvlaki")[0], dish: () => "Greek chicken" }, { any: ["feta"], grams: 30, min: 0, max: 50, optional: true }, (n) => (n ? `Crumble the ${n}.` : ""), "greek"),
  ...salad(profiles("cajun")[0], { any: ["sweetcorn", "avocado"], grams: 60, optional: true, by: { avocado: { grams: 50, min: 0, max: 100 } } }, (n, f) => (n ? (f === "avocado" ? `Slice the ${n}.` : `Drain the ${n}.`) : "")),
  ...salad({ ...profiles("satay")[0], dish: () => "Thai-style peanut chicken" }, { any: ["cucumber", "carrots"], grams: 60, optional: true }, (n, f) => (n ? `${cap(f === "carrots" ? "grate" : "slice")} the ${n}.` : ""), "thai-peanut"),
  ...salad(profiles("piri-piri")[0], { any: ["avocado"], grams: 50, min: 0, max: 100, optional: true }, (n) => (n ? `Slice the ${n}.` : "")),
];

// ---------------------------------------------------------------------------
// Skewers under the grill

const SKEWER_VEG = ["red-pepper", "courgette", "red-onion"];

function skewers(pr: Profile, title: string, carriers: string[]) {
  const B = 6;
  return family("skewers", [pr], (p): Omit<Template, "id"> & { key: string } => ({
    key: p.key,
    title: (n, f) => `${title} with ${f(1) === "basmati-rice" ? "rice" : f(1) === "pitta" ? "pitta" : "wraps"}`,
    summary: `Chunks of chicken with ${p.taste}, charred under a hot grill.`,
    minutes: 30,
    meal: ["dinner"],
    cuisine: p.cuisine,
    slots: [
      { any: CHICKEN, grams: 170, min: 110, max: 250 },
      { any: carriers, ...DRY, by: { pitta: PITTA, "tortilla-wraps": WRAPS } },
      { any: SKEWER_VEG, grams: 100, optional: true },
      oil(8, 20),
      SALT,
      PEPPER,
      ...p.slots,
    ],
    steps: (n, f) => {
      const m = shift(n, B);
      const t = f(0) === "chicken-thigh" ? 15 : 12;
      return [
        { text: `Heat the grill to high. Cut the ${n(0)} into 3 cm chunks, ${coat(join([p.rub(m), n(3) && "the oil"]), n(4), n(5))}.` },
        f(1) === "basmati-rice" ? cookStarch(f(1), n(1), n(4)) : false,
        {
          text: `Thread the ${n(0)}${n(2) ? ` and chunks of ${n(2)}` : ""} onto skewers and grill for ${t - 2}–${t} minutes, turning every few minutes, until charred at the edges and cooked through with no pink.`,
          minutes: t,
        },
        p.glaze?.(m, n(0)) ?? false,
        f(1) !== "basmati-rice" ? warmBread(f(1), n(1)) : false,
        { text: `Serve the skewers with the ${n(1)}.${p.sauce?.(m) ? ` ${p.sauce(m)}` : ""}` },
      ];
    },
  }));
}

export const SKEWERS: Template[] = [
  ...skewers(profiles("shawarma")[0], "Chicken shish kebabs", ["pitta", "tortilla-wraps", "basmati-rice"]),
  ...skewers({ ...profiles("satay")[0], glaze: (m) => ({ text: `Warm ${the([m(0), m(1), m(2), m(3) && `${m(3)} juice`, m(4) && `crushed ${m(4)}`])} in a small pan with 4 tablespoons of water, stirring, for 1–2 minutes until smooth, for dipping.`, minutes: 2 }) }, "Chicken satay skewers", ["basmati-rice"]),
  ...skewers(profiles("souvlaki")[0], "Chicken souvlaki skewers", ["pitta", "tortilla-wraps", "basmati-rice"]),
  ...skewers(profiles("piri-piri")[0], "Piri piri chicken skewers", ["basmati-rice", "pitta", "tortilla-wraps"]),
  ...skewers(profiles("tandoori")[0], "Tandoori chicken skewers", ["basmati-rice", "pitta", "tortilla-wraps"]),
];

