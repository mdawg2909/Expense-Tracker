import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseLines } from "../shared/receipt";

// A real Lidl receipt, three ways: typed out, pasted from
// iPhone Live Text (each name on one line, its price on the next), and as the
// phone's own reader read the photo.
const read = (f: string) => parseLines(readFileSync(new URL(`../fixtures/${f}`, import.meta.url), "utf8"));
const FOODS = ["milk-semi", "white-bread", "muesli", "apples", "ham", "cheddar", "beef-mince-10", "basmati-rice", "carrots", "baked-beans", "red-onion", "pasta"];
const NOT_COOKING = [/orange juice/i, /tea/i, /custard creams/i];

describe("Lidl receipt", () => {
  for (const file of ["lidl-receipt.txt", "lidl-livetext.txt"]) {
    it(`${file}: every food, sure, with an amount; drinks and biscuits set aside`, () => {
      const r = read(file);
      const got = r.items.map((i) => i.foodId);
      for (const f of FOODS) expect(got, f).toContain(f);
      expect(r.items.filter((i) => i.uncertain).map((i) => `${i.name}: ${i.reason}`)).toEqual([]);
      expect(r.items.every((i) => (i.grams ?? 0) > 0)).toBe(true);
      expect(r.items).toHaveLength(FOODS.length);
      for (const re of NOT_COOKING) expect(r.dropped.find((d) => re.test(d.line))?.why, String(re)).toBe("not for cooking");
    });
  }

  it("names the foods plainly, with sensible amounts", () => {
    const r = read("lidl-receipt.txt");
    const by = (id: string) => r.items.find((i) => i.foodId === id)!;
    expect(by("milk-semi").grams).toBe(1136); // 2 pints
    expect(by("red-onion").name).toBe("Onions");
    expect(by("basmati-rice").name).toBe("Rice");
    expect(by("beef-mince-10").grams).toBe(500);
    expect(by("carrots").grams).toBeGreaterThanOrEqual(500); // a bag, not one carrot
    expect(by("beef-mince-10").note).toMatch(/usual pack/i);
  });

  it("the photo as the phone read it: most foods found, no junk lines to check", () => {
    const r = read("lidl-photo-ocr.txt");
    const got = new Set(r.items.map((i) => i.foodId));
    expect(FOODS.filter((f) => got.has(f)).length).toBeGreaterThanOrEqual(10);
    // nothing unrecognised is left for you to sort: unreadable lines are set aside
    expect(r.items.filter((i) => !i.foodId).map((i) => i.raw)).toEqual([]);
  });
});
