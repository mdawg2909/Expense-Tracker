import { describe, expect, it } from "vitest";
import { editTarget, rangeFor, sane, snackProblem } from "../shared/budget";
import type { Macros } from "../shared/foods";
import { atwater, DEFAULT_TARGETS, PRESETS, type TargetSettings } from "../shared/macros";
import { hydrate } from "../src/store";

const start: Macros = { kcal: 2200, protein: 180, carbs: 200, fat: 75 };
const custom = (values: Macros, more: Partial<TargetSettings> = {}): TargetSettings => ({ ...DEFAULT_TARGETS, preset: "custom", values, ...more });
const KEYS = ["kcal", "protein", "carbs", "fat"] as const;

describe("calories are a budget the macros fit inside", () => {
  it("will not take 5,000 g of protein on 2,200 kcal", () => {
    const r = editTarget(start, "protein", 5000, 1);
    expect(r.held).toBe(true);
    expect(r.values.kcal).toBe(2200);
    expect(r.values.protein).toBe(247); // 45% of 2,200 kcal
    expect(atwater(r.values)).toBe(2200);
  });

  it("keeps the calories and shares the rest when protein changes", () => {
    const r = editTarget(start, "protein", 200, 1);
    expect(r.held).toBe(false);
    expect(r.values.kcal).toBe(2200);
    expect(r.values.protein).toBe(200);
    expect(atwater(r.values)).toBe(2200);
  });

  it("keeps protein when calories change", () => {
    const r = editTarget(start, "kcal", 2600, 1);
    expect(r.values).toMatchObject({ kcal: 2600, protein: 180 });
    expect(atwater(r.values)).toBe(2600);
  });

  it("trades carbs against fat, and leaves protein alone", () => {
    const c = editTarget(start, "carbs", 150, 1).values;
    expect(c).toMatchObject({ kcal: 2200, protein: 180, carbs: 150 });
    expect(c.fat).toBeGreaterThan(75);
    const f = editTarget(start, "fat", 60, 1).values;
    expect(f).toMatchObject({ kcal: 2200, protein: 180, fat: 60 });
    expect(f.carbs).toBeGreaterThan(200);
  });

  it("adds up whatever is typed, per day or per meal, with calories shown or hidden", () => {
    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const follow of [false, true])
      for (const parts of [1, 3, 6]) {
        let v: Macros = editTarget(start, "kcal", 2200 / parts, parts).values;
        for (let i = 0; i < 3000; i++) {
          const key = KEYS[Math.floor(rand() * (follow ? 3 : 4)) + (follow ? 1 : 0)];
          const typed = [0, -50, 5000, 1e9, rand() * 300, rand() * 3000][Math.floor(rand() * 6)];
          v = editTarget(v, key, typed, parts, follow).values;
          const why = JSON.stringify({ follow, parts, key, typed, v });
          expect(Math.abs(atwater(v) - v.kcal), why).toBeLessThanOrEqual(5);
          expect(v.kcal * parts, why).toBeGreaterThanOrEqual(1190);
          expect(v.kcal * parts, why).toBeLessThanOrEqual(6010);
          expect(v.protein * parts, why).toBeLessThanOrEqual(300);
          expect((v.protein * 4) / v.kcal, why).toBeLessThan(0.48);
          expect((v.fat * 9) / v.kcal, why).toBeGreaterThan(0.16);
          expect(v.carbs, why).toBeGreaterThan(0);
        }
      }
  });

  it("names a range that it then accepts", () => {
    for (const follow of [false, true])
      for (const key of KEYS.slice(follow ? 1 : 0)) {
        const [lo, hi] = rangeFor(start, key, 1, follow);
        expect(lo).toBeLessThan(hi);
        for (const v of [lo, hi]) {
          const r = editTarget(start, key, v, 1, follow);
          expect(r.held, `${key} ${v}`).toBe(false);
          expect(r.values[key]).toBe(v);
        }
        expect(editTarget(start, key, hi + 1, 1, follow).held).toBe(true);
      }
  });

  it("lets calories follow the macros when they are hidden", () => {
    const r = editTarget(start, "protein", 200, 1, true).values;
    expect(r).toMatchObject({ protein: 200, carbs: 200, fat: 75 });
    expect(r.kcal).toBe(atwater(r));
  });
});

describe("targets saved before the limits", () => {
  it("repairs an impossible one, keeping the calories", () => {
    const t = sane(custom({ kcal: 2200, protein: 5000, carbs: 220, fat: 80 }));
    expect(t.values.kcal).toBe(2200);
    expect(t.values.protein).toBe(165); // 30%, not the most allowed
    expect(atwater(t.values)).toBe(2200);
  });

  it("keeps possible calories and protein, and shares the rest", () => {
    const t = sane(custom({ kcal: 2200, protein: 180, carbs: 400, fat: 80 }));
    expect(t.values).toMatchObject({ kcal: 2200, protein: 180 });
    expect(atwater(t.values)).toBe(2200);
  });

  it("leaves every preset and any target that adds up as it was", () => {
    for (const { day } of Object.values(PRESETS)) {
      const t = custom(day);
      expect(sane(t)).toBe(t);
      const meal = custom({ kcal: day.kcal / 3, protein: day.protein / 3, carbs: day.carbs / 3, fat: day.fat / 3 }, { mode: "meal" });
      expect(sane(meal)).toBe(meal);
    }
  });

  it("falls back to the default when the numbers are missing", () => {
    expect(sane(custom({ kcal: 0, protein: 0, carbs: 0, fat: 0 })).values).toEqual(DEFAULT_TARGETS.values);
    expect(sane(custom({ kcal: 2200 } as Macros)).values).toEqual(DEFAULT_TARGETS.values);
  });

  it("does it when the app opens or a backup is restored", () => {
    expect(hydrate({ targets: custom({ kcal: 2200, protein: 5000, carbs: 220, fat: 80 }) }).targets.values.protein).toBe(165);
  });
});

describe("numbers off a packet", () => {
  it("takes a normal one, and one with calories only", () => {
    expect(snackProblem({ kcal: 520, protein: 30, carbs: 50, fat: 22 })).toBeNull();
    expect(snackProblem({ kcal: 520, protein: 0, carbs: 0, fat: 0 })).toBeNull();
    expect(snackProblem({ kcal: 220, protein: 1, carbs: 5, fat: 0 })).toBeNull(); // wine: alcohol is not a macro
  });
  it("stops one that cannot be right", () => {
    expect(snackProblem({ kcal: 20000, protein: 5000, carbs: 0, fat: 0 })).toBe("size");
    expect(snackProblem({ kcal: 300, protein: 200, carbs: 50, fat: 10 })).toBe("sum");
    expect(snackProblem({ kcal: 300, protein: -5, carbs: 50, fat: 10 })).toBe("size");
  });
});
