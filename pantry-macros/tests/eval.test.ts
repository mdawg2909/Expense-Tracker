import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { scoreItems, type TruthItem } from "../eval/score";
import { generateReceipts, CHAINS } from "../eval/receipts/generate";
import { FOOD_BY_ID } from "../shared/foods";
import { parseLines } from "../shared/receipt";
import type { InventoryItem } from "../shared/types";

const item = (foodId: string | null, grams: number | null, raw: string, unit: InventoryItem["unit"] = "g", quantity = grams): InventoryItem => ({
  id: raw, foodId, name: raw, quantity, unit, grams, uncertain: foodId == null, raw, source: "receipt",
});
const truth = (foodId: string, grams: number | null, unit: TruthItem["unit"] = "g", quantity: number | null = grams): TruthItem => ({ foodId, grams, quantity, unit });

describe("scoreItems", () => {
  it("counts right foods, wrong amounts and extra lines", () => {
    const s = scoreItems(
      [item("chicken-breast", 1000, "CHKN BRST 1KG"), item("basmati-rice", 900, "BAS RCE 1KG"), item(null, 350, "PRVNCL SCE")],
      [truth("chicken-breast", 1000), truth("basmati-rice", 1000)],
    );
    expect(s).toMatchObject({ tp: 2, fp: 1, fn: 0, amountRight: 1, lines: 2, lineAccuracy: 0.5 });
    expect(s.mistakes.some((m) => m.includes("basmati-rice"))).toBe(true);
  });

  it("matches counted items by number, not weight", () => {
    const s = scoreItems([item("eggs", 600, "EGGS 12", "each", 12)], [truth("eggs", null, "each", 12)]);
    expect(s.lineAccuracy).toBe(1);
  });

  it("counts a missed food as a false negative", () => {
    const s = scoreItems([], [truth("oats", 1000)]);
    expect(s).toMatchObject({ tp: 0, fn: 1, lineAccuracy: 0 });
  });
});

describe("generateReceipts", () => {
  const a = generateReceipts(1, 70);
  it("is deterministic", () => {
    expect(generateReceipts(1, 70)).toEqual(a);
  });
  it("covers all seven chains", () => {
    expect(CHAINS).toHaveLength(7);
    expect(new Set(a.map((r) => r.chain)).size).toBe(7);
  });
  it("labels only foods the app knows", () => {
    for (const r of a) for (const t of r.truth) expect(FOOD_BY_ID[t.foodId], `${r.id} ${t.foodId}`).toBeTruthy();
  });
  it("holds back about a third", () => {
    const held = a.filter((r) => r.split === "heldout").length / a.length;
    expect(held).toBeGreaterThan(0.2);
    expect(held).toBeLessThan(0.46);
  });
});

describe("text layer regression gate", () => {
  it("train accuracy has not dropped below the recorded baseline", () => {
    expect(existsSync("eval/baseline.json"), "run npm run eval -- --record").toBe(true);
    const base = JSON.parse(readFileSync("eval/baseline.json", "utf8")) as { text: { train: number } };
    const train = generateReceipts(1, 70).filter((r) => r.split === "train");
    let right = 0;
    let lines = 0;
    for (const r of train) {
      const s = scoreItems(parseLines(r.text).items, r.truth);
      right += s.amountRight;
      lines += s.lines;
    }
    expect(right / lines).toBeGreaterThanOrEqual(base.text.train - 0.02);
  });
});

describe("photo regression gate", () => {
  it("fails when the photo score drops more than 2 points below the recorded floor", async () => {
    const { belowFloor } = await import("../eval/score");
    expect(belowFloor(0.86, 0.879)).toBe(false);
    expect(belowFloor(0.85, 0.879)).toBe(true);
    expect(belowFloor(0.5, undefined)).toBe(false); // nothing recorded yet
  });
});
