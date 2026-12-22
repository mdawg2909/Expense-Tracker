import { describe, expect, it } from "vitest";
import { plateShares, verdict } from "../shared/plate";
import { fitAgainst } from "../shared/macros";

const target = { kcal: 800, protein: 60, carbs: 80, fat: 27 };
const say = (m: Partial<typeof target>) => verdict(fitAgainst({ ...target, ...m }, target, 10));

describe("plate view: a recipe without its calories", () => {
  it("splits the plate by where the energy comes from, and fills it exactly", () => {
    const p = plateShares({ kcal: 0, protein: 50, carbs: 50, fat: 10 });
    expect(p.protein + p.carbs + p.fat).toBeCloseTo(100, 9);
    expect(p.protein).toBeCloseTo((200 / 490) * 100, 5);
    expect(plateShares({ kcal: 0, protein: 0, carbs: 0, fat: 0 })).toEqual({ protein: 0, carbs: 0, fat: 0 });
  });
  it("says how it sits in words, with no number", () => {
    expect(say({})).toBe("On target");
    expect(say({ kcal: 1100 })).toBe("A bigger plate");
    expect(say({ kcal: 500 })).toBe("A lighter plate");
    expect(say({ protein: 30 })).toBe("Low on protein");
    expect(say({ carbs: 130 })).toBe("Heavy on carbs");
    expect(say({ fat: 60, kcal: 900 })).toBe("Heavy on fat");
  });
});
