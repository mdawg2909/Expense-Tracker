import { describe, expect, it } from "vitest";
import { parseLines } from "../shared/receipt";
import { splitConfident } from "../shared/pantry";

const receipt = (...lines: string[]) => ["TESCO", ...lines, "TOTAL £9.99"].join("\n");

// Products the app has no food for, but whose names contain one it does.
const OFF_TABLE = [
  "PASTA SAUCE 500G     £1.20",
  "ALMOND MILK 1L     £1.50",
  "COCONUT MILK 400ML     £1.10",
  "OAT MILK 1L     £1.60",
  "OATLY OAT DRINK 1L     £1.90",
  "RICE PUDDING 400G     £0.90",
  "EGG FRIED RICE 250G     £1.00",
  "SALMON FLAVOUR CAT FOOD 400G     £1.80",
  "CHEESE AND ONION CRISPS 6PK     £1.75",
  "GARLIC BREAD 2PK     £1.00",
  "COCONUT OIL 300ML     £3.00",
  "SALMON PATE 115G     £1.50",
  "TUNA PASTA BAKE 400G     £3.00",
  "BREAD SAUCE MIX 40G     £0.80",
  "APPLE JUICE 1L     £1.20",
  "BANANA BREAD 300G     £2.00",
];

describe("a product the app has no food for is never added as a guess", () => {
  for (const line of OFF_TABLE) {
    it(line.split("  ")[0], () => {
      const { sure } = splitConfident(parseLines(receipt(line), "receipt").items);
      expect(sure).toEqual([]);
    });
  }

  it("oat milk does not merge into the real milk on the same receipt", () => {
    const r = parseLines(receipt("MILK SEMI SKIMMED 2.272L     £1.45", "OAT MILK 1L     £1.60"), "receipt");
    const milk = r.items.filter((i) => i.foodId === "milk-semi");
    expect(milk.map((i) => i.grams)).toContain(2272);
    const { sure } = splitConfident(r.items);
    expect(sure.map((i) => [i.foodId, i.grams])).toEqual([["milk-semi", 2272]]);
  });

  it("a typed 'oat milk' is held too", () => {
    const { sure } = splitConfident(parseLines("oat milk 1l", "typed").items);
    expect(sure).toEqual([]);
  });

  it("still adds the everyday lines it knows without a tap", () => {
    const r = parseLines(
      receipt("BRIT CHKN BRST FLLTS 1KG     £6.50", "FREE RANGE EGGS LARGE 12     £3.10", "BASMATI RICE 1KG     £2.20", "BROCCOLI 350G     £0.65", "LEAN BEEF MINCE 5% 500G     £3.50", "GREEK STYLE YOGHURT 500G     £1.20"),
      "receipt",
    );
    const { sure, check } = splitConfident(r.items);
    expect(check.map((i) => i.raw)).toEqual([]);
    expect(sure).toHaveLength(6);
  });

  it("says which words it could not place", () => {
    const r = parseLines(receipt("PASTA SAUCE 500G     £1.20"), "receipt");
    expect(r.items.find((i) => i.foodId === "pasta")?.reason).toMatch(/SAUCE/);
  });
});

describe("variety words", () => {
  it("are listed only for foods the app has", async () => {
    const { VARIETY } = await import("../shared/receipt");
    const { FOOD_BY_ID } = await import("../shared/foods");
    expect(Object.keys(VARIETY).filter((id) => !FOOD_BY_ID[id])).toEqual([]);
  });
});
