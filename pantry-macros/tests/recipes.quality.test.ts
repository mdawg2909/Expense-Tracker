/**
 * Recipe library quality: breadth, reliability on random pantries, and a cook's
 * read of every template under every combination of dropped slots and every
 * food a slot accepts.
 */
import { describe, expect, it } from "vitest";
import { DEFAULT_STAPLES, FOOD_BY_ID, FOODS } from "../shared/foods";
import { perMealTarget, PRESETS, PRESET_ORDER } from "../shared/macros";
import { kitchenName, slotFor, suggestRecipes, TEMPLATES } from "../shared/recipes";
import type { RecipeStep } from "../shared/types";
import { measure, randomPantries, rng } from "./helpers/pantries";
import { MENTION, RANGE } from "./helpers/words";

/** How a starch must be cooked: a verb and a time in the same sentence (or the step's timer). */
const COOK: Record<string, { how: RegExp; min: number; max: number }[]> = {
  "basmati-rice": [{ how: /\b(simmer|boil)/i, min: 10, max: 20 }],
  quinoa: [{ how: /\b(simmer|boil)/i, min: 12, max: 18 }],
  couscous: [{ how: /\bboiling\b[^.]*\b(water|stock)\b|\bjust-boiled\b/i, min: 4, max: 10 }],
  pasta: [{ how: /\b(boil|simmer)/i, min: 8, max: 12 }],
  "wholewheat-pasta": [{ how: /\b(boil|simmer)/i, min: 9, max: 14 }],
  potatoes: [{ how: /\broast/i, min: 30, max: 45 }, { how: /\b(boil|simmer)/i, min: 12, max: 20 }, { how: /\bfry/i, min: 12, max: 20 }, { how: /\bmicrowave/i, min: 6, max: 12 }],
  "sweet-potato": [{ how: /\broast/i, min: 25, max: 40 }, { how: /\b(boil|simmer)/i, min: 10, max: 20 }, { how: /\bfry/i, min: 10, max: 15 }, { how: /\bmicrowave/i, min: 5, max: 10 }],
  lentils: [{ how: /\bsimmer/i, min: 15, max: 25 }],
  "egg-noodles": [{ how: /\b(boil|simmer|cook)/i, min: 3, max: 6 }],
  "rice-noodles": [{ how: /\b(just-boiled|boiling)\b|\bsoak/i, min: 4, max: 10 }],
};
/** Never: couscous is soaked, not simmered. */
const NEVER: Record<string, RegExp> = { couscous: /\bsimmer|\bboil(?!ing)/i };

/** A step that names the food must say when it is done. */
const DONE: Record<string, RegExp> = {
  "chicken-breast": /\bno pink\b/i, "chicken-thigh": /\bno pink\b/i, "turkey-mince": /\bno pink\b/i, "beef-mince-5": /\bno pink\b/i, "beef-mince-10": /\bno pink\b/i,
  salmon: /\bflakes?\b/i, cod: /\bflakes?\b/i, prawns: /\buntil (they are |they turn )?pink\b|\bturn(s|ed)? pink\b|\bpink all over\b/i,
  eggs: /\bset\b|\brunny\b|\bhard-boiled\b|\bjammy\b/i, tofu: /\bgolden\b|\bcrisp\b/i,
};

const SEASONERS = ["salt", "soy-sauce", "feta", "cheddar", "stock-cube"];
const SCAR = /\s{2}|\s[,.]|\bthe (?:and|with|in|on|over|into|of)\b|\b(?:and|with|the|of)\s*[,.]|\band\s*$|,\s*and\b\s*(?:[,.]|$)|^\s*$|\(\s*\)|\.\./i;
const HEAT = /\b(fry|fries|simmer|boil|roast|bake|grill|poach|steam|scramble|soften|wilt|microwave)\b|\btoast the\b|\bbrown the\b|\bcook (the|for|it|them|over)\b/i;
const PROPER = new Set([
  "Greek", "Spanish", "Indian", "Mexican", "Korean-style", "Moroccan-style", "Japanese-style", "Italian", "Cajun", "Niçoise", "Caesar", "Thai-style", "Thai",
  "BBQ-style", "Mexican-style", "Spanish-style", "Singapore-style", "Jamaican-style", "Tuscan", "Turkish", "Turkish-style", "Kiev", "Florentine", "Greek-style",
  "Indian-style", "Chinese-style", "Hawaiian-style", "Mediterranean", "Persian-style", "Hungarian-style", "Cuban-style", "Malaysian-style", "Bombay", "Bircher",
]);

const minutesIn = (s: string) => [...s.matchAll(/(\d+)(?:–(\d+))? min/g)].flatMap((m) => [Number(m[1]), ...(m[2] ? [Number(m[2])] : [])]);
const sentences = (steps: RecipeStep[]) => steps.flatMap((s) => s.text.split(/(?<=[.!?])\s+/).map((text) => ({ text, minutes: s.minutes })));

type Variant = { label: string; title: string; steps: RecipeStep[]; kept: Map<number, string> };

/** Every template, every combination of droppable slots, and every food each slot accepts. */
function* variants(): Generator<[(typeof TEMPLATES)[number], Variant, boolean]> {
  const r = rng(7);
  for (const t of TEMPLATES) {
    const droppable = t.slots.map((s, i) => ({ s, i })).filter(({ s }) => s.optional || s.min === 0).map(({ i }) => i);
    const combos: number[][] = [t.slots.map(() => 0)];
    for (let k = 0; k < 3; k++) combos.push(t.slots.map((s) => Math.floor(r() * s.any.length)));
    t.slots.forEach((s, i) => s.any.forEach((_, a) => a > 0 && combos.push(t.slots.map((_, j) => (j === i ? a : 0)))));
    for (let mask = 0; mask < 1 << droppable.length; mask++) {
      const gone = new Set(droppable.filter((_, b) => mask & (1 << b)));
      // all food choices with nothing dropped or everything dropped; a sample in between
      const use = mask === 0 || mask === (1 << droppable.length) - 1 ? combos : combos.slice(0, 2);
      for (const combo of use) {
        const kept = new Map<number, string>();
        t.slots.forEach((s, i) => !gone.has(i) && kept.set(i, s.any[combo[i]]));
        const n = (i: number) => (kept.has(i) ? kitchenName(kept.get(i)!) : "");
        const f = (i: number) => kept.get(i) ?? "";
        const steps = t.steps(n, f).filter((x): x is RecipeStep => !!x);
        yield [t, { label: `${t.id} [${[...kept.values()].join(", ")}]`, title: t.title(n, f), steps, kept }, mask === 0];
      }
    }
  }
}

const ALL = [...variants()];

describe("breadth", () => {
  it("has at least 45 templates with unique ids", () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(45);
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
  });

  it("spans breakfast, lunch and dinner and several cuisines", () => {
    const by = (m: string) => TEMPLATES.filter((t) => t.meal.includes(m as never)).length;
    expect(by("breakfast")).toBeGreaterThanOrEqual(8);
    expect(by("lunch")).toBeGreaterThanOrEqual(12);
    expect(by("dinner")).toBeGreaterThanOrEqual(20);
    const cuisines = new Set(TEMPLATES.map((t) => t.cuisine));
    for (const c of ["British", "Italian", "Mexican-style", "Indian-style", "East Asian-style", "Mediterranean"]) expect(cuisines, c).toContain(c);
    expect(cuisines.size).toBeGreaterThanOrEqual(7);
  });

  it("is a weeknight: 45 minutes or less, or overnight", () => {
    for (const t of TEMPLATES) expect(t.minutes, t.id).toBeLessThanOrEqual(45);
  });

  it("uses every non-staple food in at least 3 templates", () => {
    const count: Record<string, number> = {};
    for (const t of TEMPLATES) for (const id of new Set(t.slots.flatMap((s) => s.any))) count[id] = (count[id] ?? 0) + 1;
    // Beef and fish are kept few on purpose (the user asked for chicken first, less beef
    // and fish for now). Squash and chutney wait for the oven and curry dishes still to come.
    const LATER = new Set(["beef-mince-5", "beef-mince-10", "salmon", "cod", "tuna-water", "butternut-squash", "mango-chutney"]);
    const short = FOODS.filter((f) => !f.staple && !LATER.has(f.id) && (count[f.id] ?? 0) < 3).map((f) => `${f.id}: ${count[f.id] ?? 0}`);
    expect(short).toEqual([]);
  });

  it("only uses foods the app knows", () => {
    for (const t of TEMPLATES) for (const s of t.slots) for (const id of s.any) expect(FOOD_BY_ID[id], `${t.id}: ${id}`).toBeDefined();
  });
});

describe("workable: every template, every dropped slot, every food a slot accepts", () => {
  const report = (problems: string[]) => expect([...new Set(problems)].slice(0, 30)).toEqual([]);

  it("has 3 to 6 steps and no text scars", () => {
    const problems: string[] = [];
    for (const [, v] of ALL) {
      if (v.steps.length < 3 || v.steps.length > 6) problems.push(`${v.label}: ${v.steps.length} steps`);
      for (const text of [v.title, ...v.steps.map((s) => s.text)]) if (SCAR.test(text)) problems.push(`${v.label}: "${text}"`);
    }
    report(problems);
  });

  it("mentions every ingredient in the method", () => {
    const problems: string[] = [];
    for (const [, v] of ALL) {
      const method = v.steps.map((s) => s.text).join(" ");
      for (const id of v.kept.values()) if (!MENTION[id].test(method)) problems.push(`${v.label}: method never mentions ${id}`);
    }
    report(problems);
  });

  it("never names a food that is not in the recipe", () => {
    const problems: string[] = [];
    for (const [, v] of ALL) {
      const keptRes = [...v.kept.values()].map((id) => MENTION[id]);
      const kept = new Set(v.kept.values());
      for (const text of [v.title, ...v.steps.map((s) => s.text)]) {
        for (const f of FOODS) {
          if (kept.has(f.id)) continue;
          const m = text.match(MENTION[f.id]);
          if (m && !keptRes.some((k) => k.test(m[0]))) problems.push(`${v.label}: "${text}" names ${f.id}`);
        }
      }
    }
    report(problems);
  });

  it("cooks each starch the right way for that starch", () => {
    const problems: string[] = [];
    for (const [, v] of ALL) {
      const ss = sentences(v.steps);
      for (const id of new Set(v.kept.values())) {
        const about = ss.filter((s) => MENTION[id].test(s.text));
        if (NEVER[id]) for (const s of about) if (NEVER[id].test(s.text)) problems.push(`${v.label}: "${s.text}" is wrong for ${id}`);
        const rules = COOK[id];
        if (!rules) continue;
        const ok = about.some((s) => rules.some((r) => r.how.test(s.text) && (minutesIn(s.text).length ? minutesIn(s.text) : s.minutes ? [s.minutes] : []).some((m) => m >= r.min && m <= r.max)));
        if (!ok) problems.push(`${v.label}: no right method and time for ${id} in "${about.map((s) => s.text).join(" | ")}"`);
      }
    }
    report(problems);
  });

  it("says when meat, fish, eggs and tofu are done", () => {
    const problems: string[] = [];
    for (const [, v] of ALL) {
      for (const id of new Set(v.kept.values())) {
        const cue = DONE[id];
        if (cue && !v.steps.some((s) => MENTION[id].test(s.text) && cue.test(s.text))) problems.push(`${v.label}: no doneness cue for ${id}`);
      }
    }
    report(problems);
  });

  it("gives the oven in °C with the fan figure", () => {
    const problems: string[] = [];
    for (const [, v] of ALL) {
      const method = v.steps.map((s) => s.text).join(" ");
      if (/\boven\b|\broast|\bbak(e|ed|ing)\b(?! beans)/i.test(method) && !/\b\d{3}°C \(\d{3}°C fan\)/.test(method)) problems.push(`${v.label}: oven without °C and fan`);
      if (/°C(?! \(\d{3}°C fan\)| fan\))/.test(method)) problems.push(`${v.label}: a temperature without the fan figure`);
    }
    report(problems);
  });

  it("seasons every savoury dish", () => {
    const problems: string[] = [];
    for (const [t, v] of ALL) if (!t.sweet && !SEASONERS.some((id) => [...v.kept.values()].includes(id))) problems.push(`${v.label}: not seasoned`);
    report(problems);
  });

  it("gives a timer for every step that cooks", () => {
    const problems: string[] = [];
    for (const [, v] of ALL) for (const s of v.steps) if (HEAT.test(s.text.replace(/\bheat the (grill|oven)\b[^.]*\./gi, "")) && !s.minutes) problems.push(`${v.label}: "${s.text}" has no time`);
    report(problems);
  });

  it("states minutes that agree with the steps", () => {
    const problems: string[] = [];
    for (const [t, v, full] of ALL) {
      // a "Meanwhile" step runs alongside the step before it
      const groups: number[] = [];
      for (const s of v.steps) {
        if (/^(Meanwhile|While)\b/.test(s.text) && groups.length) groups[groups.length - 1] = Math.max(groups[groups.length - 1], s.minutes ?? 0);
        else groups.push(s.minutes ?? 0);
      }
      const chain = groups.reduce((a, b) => a + b, 0);
      const lower = Math.max(chain, ...v.steps.map((s) => s.minutes ?? 0));
      if (t.minutes < lower) problems.push(`${v.label}: says ${t.minutes} min, steps take ${lower}`);
      if (full && t.minutes > lower + 20) problems.push(`${v.label}: says ${t.minutes} min, steps take only ${lower}`);
    }
    report(problems);
  });

  it("never makes a cook's mistake", () => {
    const WRONG: [RegExp, string][] = [
      [/\bmince\b[^.]*\b(wedges|fillets?|strips)\b|\b(slice|halve|cut) the (beef|turkey) mince\b/i, "mince cut like a joint"],
      [/\bprawns?\b[^.]*\bfor (1[0-9]|[2-9]\d) min/i, "prawns cooked for 10 minutes or more"],
      [/\byog(h)?urt\b[^.]*\b(boil|simmer)\b(?![^.]*\b(off the heat|take off)\b)/i, "yoghurt boiled (it splits)"],
      [/\bspinach\b[^.]*\broast/i, "roast spinach"],
      [/\bavocado\b[^.]*\b(fry|roast|bake|simmer)/i, "cooked avocado"],
    ];
    const problems: string[] = [];
    for (const [, v] of ALL) for (const s of sentences(v.steps)) for (const [re, why] of WRONG) if (re.test(s.text)) problems.push(`${v.label}: ${why}: "${s.text}"`);
    report(problems);
  });
});

describe("realistic amounts", () => {
  it("every slot's range sits inside the food's sensible serving", () => {
    const problems: string[] = [];
    for (const t of TEMPLATES) {
      t.slots.forEach((slot, i) => {
        for (const id of slot.any) {
          const s = slotFor(slot, id);
          const [lo, hi] = RANGE[id];
          const where = `${t.id} slot ${i} ${id}`;
          if (s.max == null) {
            if (s.grams < lo || s.grams > hi) problems.push(`${where}: fixed ${s.grams} g outside ${lo}–${hi}`);
          } else {
            const min = s.min ?? 0;
            if (s.max > hi) problems.push(`${where}: max ${s.max} > ${hi}`);
            if (min < lo) problems.push(`${where}: min ${min} < ${lo}`);
            if (s.grams < min || s.grams > s.max) problems.push(`${where}: starts at ${s.grams}, outside ${min}–${s.max}`);
          }
        }
      });
    }
    expect(problems).toEqual([]);
  });

  it("fitted recipes from random pantries stay inside those servings", () => {
    const problems: string[] = [];
    for (const preset of PRESET_ORDER) {
      const target = perMealTarget({ preset, mode: "day", meals: 3, tolerance: 10, values: PRESETS[preset].day });
      for (const inventory of randomPantries(60, 99)) {
        for (const r of suggestRecipes({ inventory, staples: DEFAULT_STAPLES, target, tolerance: 10, allowExtras: false })) {
          for (const i of r.ingredients) {
            const [lo, hi] = RANGE[i.foodId!];
            if (i.grams < lo - 1e-9 || i.grams > hi + 1e-9) problems.push(`${r.id} ${i.foodId}: ${i.grams} g outside ${lo}–${hi}`);
          }
        }
      }
    }
    expect([...new Set(problems)].slice(0, 30)).toEqual([]);
  });
});

describe("good: written as a recipe developer would", () => {
  it("has sentence-case titles, unique across the library", () => {
    const problems: string[] = [];
    const titles = new Map<string, string>();
    for (const [t, v, full] of ALL) {
      const title = v.title.charAt(0).toUpperCase() + v.title.slice(1);
      if (!/^[\p{L}\p{N} ,'’&-]+$/u.test(title)) problems.push(`${v.label}: "${title}" has odd characters`);
      for (const w of title.slice(1).match(/\b[A-Z][\p{L}-]*/gu) ?? []) if (!PROPER.has(w)) problems.push(`${v.label}: "${title}" is not sentence case (${w})`);
      if (full && v.kept.size === t.slots.length) {
        if (titles.has(title) && titles.get(title) !== t.id) problems.push(`"${title}" used by ${t.id} and ${titles.get(title)}`);
        titles.set(title, t.id);
      }
    }
    expect([...new Set(problems)].slice(0, 30)).toEqual([]);
  });

  it("has a one-line summary ending in a full stop", () => {
    for (const t of TEMPLATES) {
      expect(t.summary, t.id).toMatch(/^[A-Z][^\n]{10,140}\.$/);
    }
  });
});

describe("reliability on random pantries", () => {
  // 300 pantries of 6–14 foods, at least one protein, UK pack sizes; 3 meals a day, ±10%, no extras.
  const results = measure(randomPantries(300));
  // Measured on 2026-12-16 before this library: 0% of pantries had 3 or more on target for every preset.
  // With 187 templates: cut 23%, lean bulk 6%, maintenance 21%, high protein 26%, low carb 1%.
  // On 2026-12-22 five foods joined the pool (10% mince, ham, white bread, muesli, baked beans), so a random
  // pantry is spread thinner. On pantries without them the figures held (21, 7, 19, 25, 0); over the wider
  // pool they are 19, 7, 17, 23, 0. tests/everyday.test.ts holds the library to real shops instead.
  // The floors sit just under those, so a change that loses reliability fails here.
  const FLOOR: Record<string, { share: number; median: number }> = {
    cut: { share: 0.17, median: 0 }, "lean-bulk": { share: 0.04, median: 0 }, maintenance: { share: 0.15, median: 0 }, "high-protein": { share: 0.23, median: 0 }, "low-carb": { share: 0.0, median: 0 },
  };
  for (const r of results) {
    it(`${r.preset}: ${(r.atLeast3 * 100).toFixed(0)}% of pantries have 3+ recipes on target, median ${r.median}`, () => {
      expect(r.atLeast3).toBeGreaterThanOrEqual(FLOOR[r.preset].share);
      expect(r.median).toBeGreaterThanOrEqual(FLOOR[r.preset].median);
    });
  }
});
