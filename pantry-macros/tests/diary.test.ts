import { describe, expect, it } from "vitest";
import { dayKey, dayTarget, eatBy, eatenOn, eatPortion, keepLeftovers, nextMeal, readSnack, type Entry } from "../shared/diary";
import { DEFAULT_TARGETS } from "../shared/macros";

const at = (h: number, d = 10) => new Date(2026, 11, d, h).getTime();
const meal = (kcal: number, protein: number, carbs: number, fat: number, when = at(13)): Entry => ({ id: "e", at: when, title: "Lunch", macros: { kcal, protein, carbs, fat } });

describe("the day so far", () => {
  it("counts a late-night plate towards the evening before", () => {
    expect(dayKey(at(1, 11))).toBe(dayKey(at(20, 10)));
    expect(dayKey(at(5, 11))).not.toBe(dayKey(at(20, 10)));
  });

  it("adds up one day only", () => {
    const d = [meal(700, 50, 70, 20), meal(300, 20, 30, 10, at(19)), meal(999, 9, 9, 9, at(13, 9))];
    expect(eatenOn(d, dayKey(at(20)))).toEqual({ kcal: 1000, protein: 70, carbs: 100, fat: 30 });
  });

  it("leaves the target alone until something is eaten", () => {
    const n = nextMeal(DEFAULT_TARGETS, [], at(9));
    expect(n.target.kcal).toBeCloseTo(800);
    expect(n.mealsLeft).toBe(3);
    expect(n.changed).toBe(false);
  });

  it("shares what is left between the meals left", () => {
    // 2400/200/220/80 a day, 600/40/60/20 eaten: 1800/160/160/60 over two meals
    const n = nextMeal(DEFAULT_TARGETS, [meal(600, 40, 60, 20)], at(18));
    expect(n.mealsLeft).toBe(2);
    expect(n.target.protein).toBeCloseTo(80);
    expect(n.target.carbs).toBeCloseTo(80);
    expect(n.changed).toBe(true);
    expect(n.left.kcal).toBeCloseTo(1800);
  });

  it("does not spend a meal on a snack", () => {
    expect(nextMeal(DEFAULT_TARGETS, [meal(105, 1, 27, 0)], at(11)).mealsLeft).toBe(3);
  });

  it("never shrinks or swells a meal past reason", () => {
    const big = nextMeal(DEFAULT_TARGETS, [meal(1900, 60, 230, 78)], at(18));
    expect(big.target.carbs).toBeGreaterThanOrEqual((220 / 3) * 0.65 - 1e-9);
    const small = nextMeal(DEFAULT_TARGETS, [meal(450, 5, 50, 20), meal(450, 5, 50, 20)], at(20));
    expect(small.target.protein).toBeLessThanOrEqual((200 / 3) * 1.35 + 1e-9);
  });

  it("says when the day is done and goes back to the usual meal", () => {
    const n = nextMeal(DEFAULT_TARGETS, [meal(800, 70, 70, 25), meal(800, 70, 70, 25), meal(750, 60, 75, 25)], at(21));
    expect(n.done).toBe(true);
    expect(n.target.kcal).toBeCloseTo(800);
  });

  it("knows the day from a per-meal target", () => {
    expect(dayTarget({ ...DEFAULT_TARGETS, mode: "meal", meals: 3, values: { kcal: 800, protein: 60, carbs: 70, fat: 30 } }).kcal).toBe(2400);
  });
});

describe("typed food", () => {
  it("works out a snack from plain words", () => {
    const r = readSnack("2 eggs\n1 banana")!;
    expect(r.macros.protein).toBeGreaterThan(12);
    expect(r.title).toBe("Eggs and bananas");
    expect(r.unknown).toEqual([]);
  });
  it("names what it could not count", () => {
    expect(readSnack("1 banana, unicorn pie")!.unknown).toEqual(["Unicorn pie"]);
    expect(readSnack("1 banana, unicorn pie")!.title).toBe("Bananas"); // only what was counted
    expect(readSnack("unicorn pie")!.macros.kcal).toBe(0);
    expect(readSnack("  ")).toBeNull();
  });
});

describe("leftovers", () => {
  const batch = (rice: boolean) => keepLeftovers({ id: "r", title: "Curry", perServing: { kcal: 500, protein: 40, carbs: 50, fat: 10 }, ingredients: [{ foodId: rice ? "basmati-rice" : "potatoes" }] } as never, 3, at(19), false);

  it("keeps rice a day and the rest two", () => {
    expect(eatBy(batch(true), at(20)).daysLeft).toBe(1);
    expect(eatBy(batch(false), at(20)).daysLeft).toBe(2);
    expect(eatBy(batch(true), at(9, 12)).daysLeft).toBeLessThan(0);
  });
  it("never puts a date on frozen portions", () => {
    expect(eatBy({ ...batch(true), frozen: true }, at(9, 20)).daysLeft).toBeNull();
  });
  it("eats one portion at a time and logs it", () => {
    let b = [batch(false)];
    const one = eatPortion(b, b[0].id, at(13, 11));
    expect(one.leftovers[0].portions).toBe(2);
    expect(one.entry!.macros.kcal).toBe(500);
    b = eatPortion(eatPortion(one.leftovers, b[0].id, 0).leftovers, b[0].id, 0).leftovers;
    expect(b).toEqual([]);
  });
});
