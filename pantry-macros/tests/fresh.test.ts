import { describe, expect, it } from "vitest";
import { daysLeft, freshNote, shelves, soonIds } from "../shared/fresh";
import { addToPantry } from "../shared/pantry";
import type { InventoryItem } from "../shared/types";

const DAY = 86_400_000;
const now = new Date(2026, 11, 10, 18).getTime();
const item = (foodId: string, ago?: number, more: Partial<InventoryItem> = {}): InventoryItem => ({ id: foodId, foodId, name: foodId, quantity: 500, unit: "g", grams: 500, uncertain: false, source: "manual", ...(ago == null ? {} : { addedAt: now - ago * DAY }), ...more });

describe("what to use first", () => {
  it("counts down fresh food and leaves cupboard food alone", () => {
    expect(daysLeft(item("chicken-breast", 1), now)).toBeLessThanOrEqual(1);
    expect(daysLeft(item("basmati-rice", 300), now)).toBeNull();
    expect(daysLeft(item("peas", 90), now)).toBeNull(); // sold frozen
  });
  it("does not guess for food added before dates were kept, or frozen", () => {
    expect(daysLeft(item("spinach"), now)).toBeNull();
    expect(daysLeft(item("chicken-breast", 9, { frozen: true }), now)).toBeNull();
  });
  it("lists soonest first", () => {
    expect(soonIds([item("spinach", 3), item("carrots", 1), item("chicken-breast", 2)], now)).toEqual(["chicken-breast", "spinach"]);
  });
  it("puts it in words, and sends you to the pack when it is past", () => {
    expect(freshNote(item("chicken-breast", 1), now)).toMatch(/tomorrow/i);
    expect(freshNote(item("chicken-breast", 6), now)).toMatch(/check the date/i);
  });
  it("sorts the pantry into shelves, every food on exactly one", () => {
    const s = shelves([item("chicken-breast"), item("spinach"), item("basmati-rice"), item("milk-semi"), { ...item("x"), foodId: null }]);
    expect(s.map((x) => x.label)).toEqual(["Meat, fish and protein", "Fruit and veg", "Dairy", "Cupboard", "Not in the food tables"]);
    expect(s.flatMap((x) => x.items)).toHaveLength(5);
  });
  it("dates food as it arrives, and keeps frozen and fresh apart", () => {
    const { inventory } = addToPantry([item("chicken-breast", 1, { frozen: true })], [item("chicken-breast")], now);
    expect(inventory).toHaveLength(2);
    expect(inventory[1].addedAt).toBe(now);
  });
  it("forgets an old date once the old food must be gone", () => {
    expect(addToPantry([item("chicken-breast", 9)], [item("chicken-breast")], now).inventory[0].addedAt).toBe(now);
    expect(addToPantry([item("chicken-breast", 1)], [item("chicken-breast")], now).inventory[0].addedAt).toBe(now - DAY);
  });
});
