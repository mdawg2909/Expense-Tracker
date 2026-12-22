import { describe, expect, it } from "vitest";
import { enhance, SOFT_THRESHOLD } from "../shared/enhance";
import { splitConfident } from "../shared/pantry";
import { parseLines } from "../shared/receipt";

// Lines exactly as the phone's reader gave them for a real photo of a Lidl receipt.
const LINES = [
  "HIGH STREET",
  "VAT NO, GB000000000",
  "Orange Juice                           £         |",
  "Welsh SemSkimd 2P1              al        |",
  "Red Tea One Cup Tea             0.99 A",
  "Soft Medium White                  0.47 A",
  "Fruit & Nut Muesli                 1.69 A",
  "#8 Welsh Mature Cheddar = °°     1.794 [Ee |",
  "98° Beef Steak Mince 10%      ohn 2,29 ALR |",
  "89 Long Grain Rice   :    0.654 =",
  "Bl BakedBeansInTomSauce ~~ 0.22 A HEE |",
  "Onions isi dilias oh os A 0.62 A p28 |",
  "Carrots                            0.40 A",
];

describe("a noisy photo of a receipt", () => {
  const r = parseLines(LINES.join("\n"), "receipt");
  const { sure, check } = splitConfident(r.items);
  const by = (id: string) => sure.find((i) => i.foodId === id);

  it("reads past marks beside the price and before the name", () => {
    for (const id of ["cheddar", "beef-mince-10", "basmati-rice", "baked-beans", "carrots", "muesli"]) expect(by(id), id).toBeTruthy();
  });
  it("never reads a line number as an amount", () => {
    expect(by("basmati-rice")!.grams).toBe(1000);
  });
  it("keeps a food printed above the first price it could read", () => {
    expect(by("milk-semi")?.grams).toBe(1136);
  });
  it("still holds back a name with stray words in it", () => {
    expect(check.map((i) => i.foodId)).toEqual(["red-onion"]);
  });
  it("does not take shop and address lines for food", () => {
    expect(r.items).toHaveLength(9);
  });
  it("keeps counts that are real", () => {
    const eggs = parseLines("TESCO\n12 LARGE EGGS   £2.10\nMILK 2PT   £1.20\nRICE 1KG   £1.00\nTOTAL £4.30", "receipt").items.find((i) => i.foodId === "eggs")!;
    expect(eggs.quantity).toBe(12);
  });
});

describe("photo clean-up", () => {
  const w = 40, h = 40;
  // fine speckle on pale paper, as a screen's pixels or paper grain give
  const speckle = new Uint8ClampedArray(w * h * 4).map((_, i) => (i % 4 === 3 ? 255 : 190 + (((Math.floor(i / 4) % w) + Math.floor(i / 4 / w)) % 2) * 20));
  speckle.set([0, 0, 0, 255], 0);
  const spread = (g: Uint8ClampedArray) => {
    const a = Array.from({ length: 20 }, (_, i) => g[20 * w + 10 + i]);
    return Math.max(...a) - Math.min(...a);
  };
  it("smooths grain in a sharp photo and sharpens a blurry one", () => {
    expect(spread(enhance(speckle, w, h, SOFT_THRESHOLD * 2))).toBeLessThan(spread(enhance(speckle, w, h, SOFT_THRESHOLD / 2)) / 3);
  });
});
