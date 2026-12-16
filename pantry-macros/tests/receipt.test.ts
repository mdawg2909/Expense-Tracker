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

describe("till layouts from other chains", () => {
  const shop = (...lines: string[]) => ["SOME STORE", ...lines, "BREAD 800G   1.00", "TOTAL   9.99"].join("\n");
  const find = (text: string, id: string) => parseLines(text).items.find((i) => i.foodId === id);
  const only = (text: string) => parseLines(text).items.filter((i) => !/^bread/i.test(i.raw ?? ""));

  it("reads a multibuy count printed as 'N x price', 'N @ price' or 'price x N'", () => {
    for (const second of ["  2 x 0.95", "   2 @ 0.95", "  0.95 x 2", "  2 x £0.95"]) {
      const items = only(shop("PORRIDGE OATS 1KG          1.90 A", second));
      expect(items, second).toHaveLength(1);
      expect(items[0], second).toMatchObject({ foodId: "oats", grams: 2000 });
    }
  });

  it("reads a weight on the next line in any chain's format", () => {
    for (const second of ["  0.709 kg x 0.80 GBP/kg", "  0.709kg @ £0.80/kg", "   0.709 kg @ 0.80 /kg"]) {
      const items = only(shop("BANANAS                    0.57", second));
      expect(items, second).toHaveLength(1);
      expect(items[0], second).toMatchObject({ foodId: "bananas", grams: 709, uncertain: false });
    }
  });

  it("reads pints as millilitres", () => {
    expect(find(shop("SEMI SKIMMED MILK 4PT        1.45"), "milk-semi")).toMatchObject({ quantity: 2272, unit: "ml" });
    expect(find(shop("SEMI SKIMMED MILK 2 PINTS    0.95"), "milk-semi")).toMatchObject({ quantity: 1136, unit: "ml" });
  });

  it("drops savings and discounts, which print a negative price", () => {
    for (const saving of ["SPARKS OFFER          -£1.00", "Lidl Plus discount      -0.40", "OFFER PRICE SAVING   -0.25"]) {
      const r = parseLines(shop("PORRIDGE OATS 1KG    1.90", saving));
      expect(r.items.some((i) => i.raw === saving), saving).toBe(false);
    }
  });

  it("counts a thing sold singly as one, without asking", () => {
    expect(find(shop("RED PEPPER                0.55"), "red-pepper")).toMatchObject({ quantity: 1, unit: "each", uncertain: false });
    expect(find(shop("UNWAXED LEMONS            0.30"), "lemon")).toMatchObject({ quantity: 1, unit: "each" });
  });

  it("finishes a word the till cut short", () => {
    expect(find(shop("NATURAL COTTAGE CHEES 300G    1.20"), "cottage-cheese")).toMatchObject({ grams: 300 });
    expect(find(shop("ASDA WHOLEWHEAT FUSILL 500G   0.75"), "wholewheat-pasta")).toMatchObject({ grams: 500 });
  });

  it("matches a name with an extra word in the middle", () => {
    expect(find(shop("TURKEY THIGH MINCE 500G    3.00"), "turkey-mince")).toMatchObject({ grams: 500 });
    expect(find(shop("BRIT BEEF STEAK MINCE 5% 750G   4.00"), "beef-mince-5")).toMatchObject({ grams: 750 });
  });

  it("keeps chick peas as chickpeas, not peas", () => {
    expect(find(shop("CHICK PEAS IN WATER 400G    0.60"), "chickpeas")).toMatchObject({ grams: 400 });
    expect(find(shop("CHICK PEAS IN WATER 400G    0.60"), "peas")).toBeUndefined();
  });

  it("drops household lines it has not seen before", () => {
    for (const line of ["SWING BIN LINERS 50PK     1.50", "NON BIO CAPSULES 24PK    4.00"]) expect(parseLines(shop(line)).items.some((i) => i.raw === line), line).toBe(false);
  });

  it("reads own-brand Co-op lines, and still drops the operator number", () => {
    const r = parseLines(shop("CO-OP RED SPLIT LENTILS 500G     £1.04", "CO-OP LEMONS 4PK     £0.74", "14/12/2026 18:42   ST 0412 OP 23"));
    expect(r.items.find((i) => i.foodId === "lentils")).toMatchObject({ grams: 500 });
    expect(r.items.find((i) => i.foodId === "lemon")).toMatchObject({ quantity: 4 });
    expect(r.items.some((i) => /OP 23/.test(i.raw ?? ""))).toBe(false);
  });

  it("prefers the exact name over one with a word skipped", () => {
    expect(find(shop("CHICKEN THIGH FILLETS 1KG      4.00"), "chicken-thigh")).toMatchObject({ grams: 1000 });
    expect(find(shop("CHICKEN THIGH FILLETS 1KG      4.00"), "chicken-breast")).toBeUndefined();
  });

  it("does not apply a multibuy under a dropped line to the food above it", () => {
    const items = only(shop("CARROTS 500G          0.50", "KITCHEN ROLL 2PK      3.00 A", "  1.50 x 2"));
    expect(items.find((i) => i.foodId === "carrots")).toMatchObject({ grams: 500 });
  });
});

