import { describe, expect, it } from "vitest";
import { FOOD_BY_ID, FOODS, DEFAULT_STAPLES } from "../shared/foods";
import { perMealTarget, PRESETS, PRESET_ORDER } from "../shared/macros";
import { suggestRecipes, TEMPLATES } from "../shared/recipes";
import type { InventoryItem } from "../shared/types";

// The words a step or title would use for a food. A dropped food's words must not appear,
// unless a food still in the recipe uses the same word (rice, chicken).
const WORDS: Record<string, RegExp> = {
  garlic: /\bgarlic\b/i, "red-pepper": /\bpeppers?\b/i, spinach: /\bspinach\b/i, "red-onion": /\bonions?\b/i,
  "soy-sauce": /\bsoy\b/i, "peanut-butter": /\bpeanut\b/i, honey: /\bhoney\b/i, lemon: /\blemons?\b/i,
  cheddar: /\bcheese|cheddar\b/i, feta: /\bcheese|feta\b/i, eggs: /\beggs?\b/i, "greek-yogurt-0": /\byog/i,
  "cottage-cheese": /\bcottage\b/i, "milk-semi": /\bmilk\b/i, "basmati-rice": /\brice\b/i, quinoa: /\bquinoa\b/i,
  couscous: /\bcouscous\b/i, "kidney-beans": /\bbeans?\b/i, chickpeas: /\bchickpeas?\b/i, lentils: /\blentils?\b/i,
  "chicken-breast": /\bchicken\b/i, "chicken-thigh": /\bchicken\b/i, "tuna-water": /\btuna\b/i, prawns: /\bprawns?\b/i,
  "olive-oil": /\boil\b/i, butter: /(?<!peanut )\bbutter\b/i, bananas: /\bbananas?\b/i, blueberries: /\bblueberr/i, apples: /\bapples?\b/i,
};
// Text left behind by a blank name: double spaces, "the and", a dangling "and", " ,".
const SCAR = /\s{2}|\s[,.]|\bthe (?:and|with|in|on|over|into)\b|\b(?:and|with|the)\s*[,.]|\band\s*$|,\s*and\b\s*(?:[,.]|$)|^\s*$/i;

const kitchen = (id: string) => FOOD_BY_ID[id]?.name.toLowerCase() ?? id;

describe("recipe steps and titles", () => {
  it("never name a food that dropped out, and read cleanly without it, for every template", () => {
    const problems: string[] = [];
    for (const t of TEMPLATES) {
      const droppable = t.slots.map((s, i) => ({ s, i })).filter(({ s }) => s.optional || s.min === 0).map(({ i }) => i);
      for (let mask = 0; mask < 1 << droppable.length; mask++) {
        const gone = new Set(droppable.filter((_, b) => mask & (1 << b)));
        const n = (i: number) => (gone.has(i) ? "" : kitchen(t.slots[i].any[0]));
        const texts = [t.title(n), ...t.steps(n).filter((s) => !!s).map((s) => (s as { text: string }).text)];
        const keptWords = t.slots.flatMap((s, i) => (gone.has(i) ? [] : s.any.map((id) => WORDS[id]).filter(Boolean)));
        for (const i of gone) for (const id of t.slots[i].any) {
          const w = WORDS[id];
          if (!w) continue;
          for (const text of texts) {
            const shared = keptWords.some((k) => k.source === w.source || (text.match(w) && k.test(text.match(w)![0])));
            if (w.test(text) && !shared) problems.push(`${t.id} without ${id}: "${text}"`);
          }
        }
        for (const text of texts) if (SCAR.test(text)) problems.push(`${t.id} without [${[...gone].map((i) => t.slots[i].any[0]).join(", ")}]: "${text}"`);
      }
    }
    expect([...new Set(problems)].slice(0, 40)).toEqual([]);
  });

  it("are written from the fitted recipe: an ingredient fitted to 0 g is not in the method", () => {
    const inventory: InventoryItem[] = FOODS.filter((f) => !f.staple).map((f) => ({ id: f.id, foodId: f.id, name: f.name, quantity: 2000, unit: "g", grams: 2000, uncertain: false, source: "typed" }));
    const problems: string[] = [];
    for (const preset of PRESET_ORDER) {
      const target = perMealTarget({ preset, mode: "day", meals: 3, tolerance: 10, values: PRESETS[preset].day });
      for (const r of suggestRecipes({ inventory, staples: DEFAULT_STAPLES, target, tolerance: 10, allowExtras: false })) {
        const used = new Set(r.ingredients.map((i) => i.foodId));
        const usedWords = [...used].map((id) => WORDS[id!]).filter(Boolean);
        for (const [id, w] of Object.entries(WORDS)) {
          if (used.has(id)) continue;
          for (const text of [r.title, ...r.steps.map((s) => s.text)]) {
            const m = text.match(w);
            if (m && !usedWords.some((k) => k.test(m[0]))) problems.push(`${preset} ${r.title}: "${text}" names ${id}`);
          }
        }
      }
    }
    expect([...new Set(problems)]).toEqual([]);
  });
});
