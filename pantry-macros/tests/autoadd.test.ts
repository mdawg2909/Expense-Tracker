import { describe, expect, it } from "vitest";
import { parseLines } from "../shared/receipt";
import { addToPantry, applyUndo, splitConfident } from "../shared/pantry";
import type { InventoryItem } from "../shared/types";

const receipt = (...lines: string[]) => ["TESCO", ...lines, "TOTAL £9.99"].join("\n");
const item = (p: Partial<InventoryItem>): InventoryItem => ({ id: p.id ?? Math.random().toString(36).slice(2), foodId: "chicken-breast", name: "Chicken breast", quantity: 1000, unit: "g", grams: 1000, uncertain: false, source: "receipt", ...p });

describe("splitConfident: what goes straight in, what waits for a tap", () => {
  it("holds a line it has never seen for a tap, never adds it as a guess", () => {
    const r = parseLines(receipt("CHKN BRST FLTS 1KG     £6.50", "ZQX FLRB 200G     £1.00"), "receipt");
    const { sure, check } = splitConfident(r.items);
    expect(sure.map((i) => i.foodId)).toEqual(["chicken-breast"]);
    expect(check.map((i) => i.raw?.slice(0, 8))).toEqual(["ZQX FLRB"]);
  });
  it("holds a flagged item even when it matched a food", () => {
    const { sure, check } = splitConfident([item({ uncertain: true, reason: "Size unclear" })]);
    expect(sure).toEqual([]);
    expect(check).toHaveLength(1);
  });
  it("holds an item with no amount", () => {
    const { check } = splitConfident([item({ quantity: null, unit: null, grams: null })]);
    expect(check).toHaveLength(1);
  });
  it("holds everything from a soft photo", () => {
    const { sure, check } = splitConfident([item({}), item({ foodId: "eggs", name: "Eggs" })], { soft: true });
    expect(sure).toEqual([]);
    expect(check).toHaveLength(2);
  });
});

describe("addToPantry and applyUndo", () => {
  it("undo after an add gives back the pantry exactly as it was", () => {
    const before = [item({ id: "old-rice", foodId: "basmati-rice", name: "Basmati rice" })];
    const { inventory, undo } = addToPantry(before, [item({ id: "new-chicken" }), item({ id: "new-eggs", foodId: "eggs", name: "Eggs", unit: "each", quantity: 12, grams: 696 })]);
    expect(inventory).toHaveLength(3);
    expect(applyUndo(inventory, undo)).toEqual(before);
  });

  it("undo takes back only what a merge added to food you already had", () => {
    const before = [item({ id: "old-chicken", grams: 500, quantity: 500 })];
    const { inventory, undo } = addToPantry(before, [item({ id: "new-chicken" })]);
    expect(inventory).toHaveLength(1);
    expect(inventory[0]).toMatchObject({ id: "old-chicken", grams: 1500 });
    expect(applyUndo(inventory, undo)).toEqual(before);
  });

  it("undo removes exactly the added items even after you edited one, and keeps your other changes", () => {
    const before = [item({ id: "old-rice", foodId: "basmati-rice", name: "Basmati rice" })];
    const { inventory, undo } = addToPantry(before, [item({ id: "new-chicken" }), item({ id: "new-eggs", foodId: "eggs", name: "Eggs", unit: "each", quantity: 12, grams: 696 })]);
    // then: you change the eggs to 6, rename the rice, and add milk by hand
    const edited = [
      ...inventory.map((i) => (i.id === "new-eggs" ? { ...i, quantity: 6, grams: 348 } : i.id === "old-rice" ? { ...i, name: "Rice" } : i)),
      item({ id: "manual-milk", foodId: "milk-semi", name: "Semi-skimmed milk", unit: "ml", source: "manual" }),
    ];
    const after = applyUndo(edited, undo);
    expect(after.map((i) => i.id).sort()).toEqual(["manual-milk", "old-rice"]);
    expect(after.find((i) => i.id === "old-rice")?.name).toBe("Rice");
  });

  it("undo of a merge never leaves a negative amount after you cut it down", () => {
    const { inventory, undo } = addToPantry([item({ id: "old-chicken", grams: 500, quantity: 500 })], [item({ id: "new" })]);
    const cut = inventory.map((i) => ({ ...i, grams: 300, quantity: 300 })); // you used most of it
    expect(applyUndo(cut, undo)).toEqual([]);
  });
});
