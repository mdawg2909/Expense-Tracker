import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseLines, fixOcrSize } from "../shared/receipt";

const fixture = readFileSync(new URL("../fixtures/uk-receipt.txt", import.meta.url), "utf8");

describe("UK receipt fixture", () => {
  const { items, dropped } = parseLines(fixture);
  const by = (id: string) => items.find((i) => i.foodId === id);

  it("expands abbreviations into the right foods and amounts", () => {
    const expected: [string, number][] = [
      ["chicken-breast", 1000], ["beef-mince-5", 500], ["tuna-water", 580], ["eggs", 600], ["greek-yogurt-0", 500],
      ["milk-semi", 2272], ["cheddar", 400], ["basmati-rice", 1000], ["oats", 1000], ["wholewheat-pasta", 500],
      ["sweet-potato", 1000], ["broccoli", 360], ["spinach", 240], ["red-onion", 450], ["chopped-tomatoes", 800],
      ["kidney-beans", 400], ["peas", 900], ["bananas", 860],
    ];
    for (const [id, grams] of expected) expect(by(id)?.grams, id).toBe(grams);
    expect(by("eggs")).toMatchObject({ quantity: 12, unit: "each" });
    expect(by("red-onion")).toMatchObject({ quantity: 3, unit: "each" });
  });

  it("drops non-food and till lines", () => {
    const names = items.map((i) => i.raw ?? "").join("\n");
    for (const word of ["WASHING UP", "SHWR GEL", "CARRIER BAG", "TOTAL", "VISA", "LOYALTY", "THANK"]) expect(names).not.toContain(word);
    expect(dropped.filter((d) => d.why === "not food").map((d) => d.line.split(/\s{2,}/)[0])).toEqual(["WASHING UP LIQ 450ML", "SHWR GEL 250ML", "CARRIER BAG"]);
  });

  it("flags only what it could not read", () => {
    const flagged = items.filter((i) => i.uncertain);
    expect(flagged.map((i) => i.name)).toEqual(["PRVNCL SCE"]);
    expect(flagged[0].reason).toMatch(/Type what it is/);
    expect(items).toHaveLength(19);
  });
});

describe("iPhone Live Text", () => {
  it("reads a receipt scanned column by column: names first, prices after", () => {
    const text = ["GREENWAY SUPERSTORE", "CHKN BRST FLTS 1KG", "FR RNG EGGS LGE 12", "BROCC 360G", "CARRIER BAG", "TOTAL", "£6.50", "£3.10", "£0.79", "£0.10", "£10.49"].join("\n");
    const { items } = parseLines(text);
    expect(items.map((i) => [i.foodId, i.grams])).toEqual([["chicken-breast", 1000], ["eggs", 600], ["broccoli", 360]]);
  });
});

describe("typed lists", () => {
  it("reads counts, sizes and commas", () => {
    const { items } = parseLines("chicken thighs 600g, 6 eggs\n2 x chopped tomatoes 400g\nrice", "typed");
    expect(items.map((i) => [i.foodId, i.grams])).toEqual([["chicken-thigh", 600], ["eggs", 300], ["chopped-tomatoes", 800], ["basmati-rice", null]]);
  });
});

describe("text read from a photo on the phone", () => {
  // lines as Tesseract actually read a tilted, soft receipt photo
  const ocr = `GREENWAY SUPERSTORE
Tel 0161 000 6000
CHIN BRST FLTS 1XG              £6.50
LEAN BF MNCE 5% 5006            £3.80
TNA CHNKS SPRG WTR 4X1456G      £3.75
SPNCH 2406                      £1.25
CHPD TOMS 4066
2060.45                       £0.90
BANANAS LOOSE
0.860 kg @ £0.80/kg           £0.69
TOTAL                          £13.89`;
  const { items } = parseLines(ocr, "receipt");
  const by = (n: string) => items.find((i) => i.name === n)!;

  it("undoes the usual misreads: G as 6, KG as XG, a one-letter slip, @ as 0", () => {
    expect(by("Lean beef mince 5%").grams).toBe(500);
    expect(by("Spinach").grams).toBe(240);
    expect(by("Chicken breast")).toMatchObject({ grams: 1000, uncertain: true }); // CHIN → CHKN is a guess, so check it
    expect(by("Chopped tomatoes").grams).toBe(812); // 2 × 406
    expect(by("Bananas").grams).toBe(860);
    expect(items).toHaveLength(6);
  });

  it("flags amounts that look wrong instead of trusting them", () => {
    expect(by("Chopped tomatoes")).toMatchObject({ uncertain: true, reason: expect.stringMatching(/hard to read/) });
    expect(by("Tuna in spring water")).toMatchObject({ uncertain: true, reason: expect.stringMatching(/a lot/) });
    expect(by("Lean beef mince 5%").uncertain).toBe(false);
  });

  it("leaves typed lists and clean receipts alone", () => {
    expect(fixOcrSize("CHKN BRST 1KG")).toEqual({ text: "CHKN BRST 1KG", odd: false });
    expect(parseLines("chicken 500g, rice 1kg", "typed").items.map((i) => i.grams)).toEqual([500, 1000]);
  });
});
