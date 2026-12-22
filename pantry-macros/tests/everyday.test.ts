import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_STAPLES } from "../shared/foods";
import { perMealTarget, PRESETS, PRESET_ORDER, type PresetId } from "../shared/macros";
import { parseLines } from "../shared/receipt";
import { familyOf, suggestRecipes } from "../shared/recipes";
import { COMMON_SPICES } from "../shared/spices";
import type { InventoryItem } from "../shared/types";

const run = (preset: PresetId, inventory: InventoryItem[], browse: boolean) =>
  suggestRecipes({ inventory, staples: DEFAULT_STAPLES, spices: COMMON_SPICES, target: perMealTarget({ preset, mode: "day", meals: 3, tolerance: 10, values: PRESETS[preset].day }), tolerance: 10, allowExtras: browse, browse });

describe("every preset has recipes that hit it", () => {
  for (const preset of PRESET_ORDER)
    it(preset, () => {
      const hits = run(preset, [], true).filter((r) => r.fit.within);
      expect(hits.length).toBeGreaterThanOrEqual(8);
    });
});

describe("an ordinary small shop makes dinner", () => {
  const items = parseLines(readFileSync(new URL("../fixtures/lidl-livetext.txt", import.meta.url), "utf8")).items;
  it("gives at least 8 different dishes from the Lidl receipt", () => {
    expect(run("high-protein", items, false).length).toBeGreaterThanOrEqual(8);
  });
  for (const preset of ["high-protein", "maintenance", "lean-bulk"] as const)
    it(`gives at least 3 on target for ${preset}`, () => {
      const hits = run(preset, items, false).filter((r) => r.fit.within);
      expect(hits.map((r) => r.title).length).toBeGreaterThanOrEqual(3);
    });
  it("mixes kinds of dish", () => {
    expect(new Set(run("maintenance", items, false).map((r) => familyOf(r.id))).size).toBeGreaterThanOrEqual(3);
  });
});
