/**
 * The spice rack. A recipe weighs its spices as one small amount for the
 * macros ("Dried spices", 3 g), but a cook needs to know which: this reads the
 * blend a method names, gives each spice a spoon amount, and writes the names
 * into every step that mentions them.
 */
import type { Recipe, RecipeSpice } from "./types";

export interface Spice {
  id: string;
  name: string;
  words: RegExp; // how a method or a receipt names it
  gramsPerTsp: number;
  most: number; // teaspoons a serving at most
  common: boolean; // on the rack until you say otherwise
}

const s = (id: string, name: string, words: RegExp, gramsPerTsp = 2.5, most = 1, common = true): Spice => ({ id, name, words, gramsPerTsp, most, common });

// Longer names first: "smoked paprika" before "paprika", "chilli flakes" before "chilli".
export const SPICES: Spice[] = [
  s("smoked-paprika", "Smoked paprika", /\bsmoked paprika\b/i),
  s("paprika", "Paprika", /\bpaprika\b/i),
  s("cumin", "Ground cumin", /\b(ground )?cumin\b/i),
  s("turmeric", "Turmeric", /\b(ground )?turmeric\b/i, 2.5, 0.5),
  s("garam-masala", "Garam masala", /\bgaram masala\b/i),
  s("curry-powder", "Curry powder", /\b(mild |medium )?curry powder\b/i),
  s("chilli-flakes", "Chilli flakes", /\bchilli flakes\b/i, 1.8, 0.5),
  s("chilli-powder", "Chilli powder", /\b(hot |mild )?chilli powder\b|\bchilli\b/i, 2.5, 0.5),
  s("cinnamon", "Ground cinnamon", /\b(ground )?cinnamon\b/i, 2.5, 0.5),
  s("oregano", "Dried oregano", /\b(dried )?oregano\b/i),
  s("thyme", "Dried thyme", /\b(dried )?thyme\b/i),
  s("mixed-herbs", "Mixed herbs", /\b(dried )?mixed herbs\b/i),
  s("five-spice", "Chinese five-spice", /\b(chinese )?five[- ]spice\b/i, 2.5, 0.5, false),
  s("allspice", "Allspice", /\b(ground )?allspice\b/i, 2.5, 0.5, false),
  s("cayenne", "Cayenne pepper", /\bcayenne( pepper)?\b/i, 2.5, 0.25, false),
  s("rosemary", "Dried rosemary", /\b(dried )?rosemary\b/i, 1.2, 1, false),
  s("mint", "Dried mint", /\b(dried )?mint\b/i, 1.2, 1, false),
];
export const SPICE_BY_ID: Record<string, Spice> = Object.fromEntries(SPICES.map((x) => [x.id, x]));
export const COMMON_SPICES = SPICES.filter((x) => x.common).map((x) => x.id);

export const spiceIn = (text: string): Spice | undefined => SPICES.find((x) => x.words.test(text));

interface Part {
  id: string;
  share: number; // of the blend; a pinch is a fraction of one
  pinch: boolean;
}

const toPart = (text: string): Part | null => {
  const spice = spiceIn(text);
  if (!spice) return null;
  const pinch = /\bpinch\b/i.test(text);
  return { id: spice.id, pinch, share: pinch ? 0.1 : /\ba little\b/i.test(text) ? 0.5 : /\bplenty\b/i.test(text) ? 2 : 1 };
};

const mains = (parts: Part[]) => (parts.some((p) => !p.pinch) ? parts.filter((p) => !p.pinch) : parts);

/** "ground cumin and a pinch of cayenne", or "dried mint or oregano": the first choice, unless only another is on the rack. */
export function parseBlend(phrase: string, owned?: Set<string>): Part[] {
  const choices = phrase.split(/,? or /i).map((c) => c.split(/, | and /i).map(toPart).filter((p): p is Part => !!p)).filter((c) => c.length);
  return (owned && choices.find((c) => mains(c).every((p) => owned.has(p.id)))) || choices[0] || [];
}

const joinNames = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
const inText = (id: string) => (id === "five-spice" ? "Chinese five-spice" : SPICE_BY_ID[id].name.toLowerCase());

const BRACKET = /\bspices \(([^)]*)\)/gi;

/**
 * Name the spices in a recipe: each with a spoon amount per serving, and in
 * every step. With `owned`, a spice you lack is marked to buy, except a pinch,
 * which is left out.
 */
export function nameSpices(recipe: Recipe, owned?: Set<string>): Recipe {
  const weight = recipe.ingredients.find((i) => i.foodId === "spices")?.grams ?? 0;
  if (recipe.spices || weight <= 0) return recipe;
  const have = (id: string) => !owned || owned.has(id);

  const blends = new Map<string, Part[]>();
  for (const st of recipe.steps) {
    for (const [, phrase] of st.text.matchAll(BRACKET)) {
      const parts = parseBlend(phrase, owned);
      const kept = parts.filter((p) => have(p.id) || !p.pinch);
      blends.set(phrase, kept.length ? kept : parts);
    }
  }
  const all = new Map<string, Part>();
  for (const parts of blends.values()) for (const p of parts) if (!all.has(p.id) || all.get(p.id)!.share < p.share) all.set(p.id, p);
  // named straight in the method, outside a blend ("chilli flakes")
  let loose = recipe.steps.map((st) => st.text.replace(BRACKET, " ")).join(" ");
  for (const spice of SPICES) {
    const at = loose.match(spice.words);
    if (!at) continue;
    loose = loose.replace(new RegExp(spice.words, "gi"), " ");
    if (!all.has(spice.id)) all.set(spice.id, { id: spice.id, share: blends.size ? 0.1 : 1, pinch: blends.size > 0 });
  }
  if (!all.size) return recipe;

  let last = [...blends.values()][0] ?? [...all.values()];
  const steps = recipe.steps.map((st) => ({
    ...st,
    text: st.text.replace(/\bspices\b(?: \(([^)]*)\))?/gi, (_m, phrase: string | undefined) => {
      if (phrase != null) last = blends.get(phrase) ?? last;
      const names = last.map((p) => inText(p.id));
      return names.length === 1 ? names[0] : `spices (${joinNames(names)})`;
    }),
  }));

  const total = [...all.values()].reduce((a, p) => a + p.share, 0);
  const spices: RecipeSpice[] = [...all.values()].map((p) => {
    const spice = SPICE_BY_ID[p.id];
    const tsp = p.pinch ? 0.1 : Math.max(0.25, Math.min(spice.most, Math.round(((weight * p.share) / total / spice.gramsPerTsp) * 4) / 4));
    return { id: p.id, name: spice.name, tsp, ...(have(p.id) ? {} : { buy: true }) };
  });
  return { ...recipe, steps, spices, extras: [...recipe.extras, ...spices.filter((x) => x.buy).map((x) => x.name)] };
}

const QUARTERS = ["", "¼", "½", "¾"];
const mixed = (q: number) => `${Math.floor(q / 4) || ""}${QUARTERS[q % 4]}`;

/** Teaspoons as a cook measures them: "a pinch", "1¼ tsp", "1½ tbsp". */
export function spoons(tsp: number): string {
  if (tsp < 0.19) return "a pinch";
  if (tsp < 2.9) return `${mixed(Math.max(1, Math.round(tsp * 4)))} tsp`;
  return `${mixed(Math.round((tsp / 3) * 2) * 2)} tbsp`;
}
