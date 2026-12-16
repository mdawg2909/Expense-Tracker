# Pantry Macros, deeper: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the existing app measurably right and quicker to use: a scored receipt test set, traceable nutrition with cooked weights, fitter properties, remembered corrections, and a fewer-step scan flow verified in WebKit.

**Architecture:** A Node eval harness renders and degrades synthetic receipts, runs the same Tesseract + `parseLines` path the phone runs, and scores against labels. A Python import script turns raw CoFID/FDC files into `shared/nutrition.generated.json`, which `shared/foods.ts` reads. Front-end changes stay inside the Preact screens and `scanFlow.ts`.

**Tech Stack:** TypeScript, Preact, Vite, Vitest, fast-check (new dev dep), tesseract.js (Node for eval), Playwright WebKit + Chromium, axe-core (new dev dep), Python 3 + openpyxl (import only).

**Spec:** `docs/superpowers/specs/2026-12-16-pantry-macros-deeper-design.md`

## Global Constraints

- No new features, screens, accounts, sync, publishing or deploying.
- Photos deleted after reading; storage on device only; no keys in client code.
- Generator abbreviations are written independently of `ABBREV` in `shared/receipt.ts`; the held-out split is scored only at the end (T2).
- Every food records `source.db` (`CoFID 2021` | `FDC SR Legacy` | `FDC Foundation`), `source.code`, `source.name`, and `carbBasis` (`available` | `by-difference`).
- Progress shown to the user comes from Tesseract's real progress events.
- Copy rules: plain UK English, sentence case, no jargon.

## Review Focus

1. A receipt line the parser has never seen (new abbreviation): it must be held for a tap, never auto-added as the wrong food. Test in Task 6.
2. A correction that maps a raw line to "not food": remembered as dropped next time. Test in Task 5.
3. A pantry item whose food has no cooked pair (milk, yoghurt, oil): recipe shows only raw weight, no "cooked" figure. Test in Task 3.
4. Undo after auto-add when the user has already edited one of the added items: undo removes only the added items, keeps the edit's other items. Test in Task 6.
5. Text size 200% at 390 px: no horizontal overflow on Recipes and Scan. Test in Task 7.

---

### Task 1: Receipt test set and scorer

**Files:**
- Create: `eval/receipts/chains.ts` (seven chain layouts: header, line format, price column, VAT letters, multibuy and weighed formats, savings and footer lines)
- Create: `eval/receipts/products.ts` (product catalogue: shelf names per chain written by hand, true `foodId`, true grams; non-food products)
- Create: `eval/receipts/generate.ts` (`generateReceipts(seed: number, n: number): LabelledReceipt[]`)
- Create: `eval/receipts/render.mjs` (Playwright: text → photo with degradations, writes `eval/out/<id>.jpg` + `.json`)
- Create: `eval/score.ts` (`scoreItems(found: InventoryItem[], truth: TruthItem[]): Score`)
- Create: `eval/run.ts` (`npm run eval` → text layer and photo layer, train and held-out, prints table, writes `eval/out/report.json`)
- Create: `data/receipts/real/README.md` (how to add `<name>.jpg` + `<name>.json`)
- Test: `tests/eval.test.ts`

**Interfaces:**
- Produces: `interface TruthItem { foodId: string; grams: number | null; quantity: number | null; unit: Unit | null }`, `interface LabelledReceipt { id: string; chain: string; split: "train" | "heldout"; text: string; truth: TruthItem[] }`, `interface Score { tp: number; fp: number; fn: number; amountRight: number; lines: number; precision: number; recall: number; lineAccuracy: number; mistakes: string[] }`. `lineAccuracy` = food lines with right food AND amount within 5% (or matching count) / truth food lines.
- Split: `split = hash(id) % 3 === 0 ? "heldout" : "train"`, fixed.

- [ ] Step 1: test `scoreItems` on a hand case: truth [chicken 1000 g, rice 1000 g], found [chicken 1000 g, rice 900 g, "PRVNCL SCE"] → tp 2, fp 1, fn 0, amountRight 1, lineAccuracy 0.5.
- [ ] Step 2: test `generateReceipts(1, 70)` is deterministic, covers all seven chains, every truth foodId exists in `FOOD_BY_ID`, about a third held out.
- [ ] Step 3: test the text layer gate: train split `lineAccuracy` ≥ the baseline recorded in `eval/baseline.json` minus 0.02 (CI regression gate).
- [ ] Step 4: implement; run `npm test` → PASS. Run `npm run eval` → table printed; record baseline (train only) in `eval/baseline.json`.
- [ ] Step 5: commit.

### Task 2: Baseline measurement

**Files:** Create `eval/measure-ui.mjs` (WebKit iPhone 13: scan timing T1, tap count T3, T5 checks with axe-core); write `docs/superpowers/baseline-2026-12-16.md`.

- [ ] Step 1: run eval train + photo layer and UI measure on the current build; record numbers. Held-out is NOT scored here.
- [ ] Step 2: commit.

### Task 3: Nutrition from raw sources, cooked weights

**Files:**
- Create: `data/foods.map.json` (per app food id: `cofid` raw code, optional `cofidCooked` code + `yieldBy: "protein" | "dryMatter"`, or `fdc` id; with the expected source name for a guard)
- Create: `scripts/import_nutrition.py` (reads `data/raw/*`, verifies SHA256SUMS, writes `shared/nutrition.generated.json`)
- Modify: `shared/foods.ts` (per100g, source, carbBasis, `cookedYield?` from the generated JSON; keep aliases, roles, units in code)
- Modify: `shared/types.ts` (`RecipeIngredient.cookedGrams?: number`), `shared/recipes.ts` (fill `cookedGrams = round(grams × yield, 5)` when the food has a yield), `src/screens/RecipeSheet.tsx` (show "≈ N g cooked")
- Test: `tests/nutrition.test.ts`

**Interfaces:** Produces `Food.source: { db: string; code: string; name: string }`, `Food.carbBasis`, `Food.cookedYield?: number`.

- [ ] Step 1: tests: every FOOD has source.db, code, name; chicken-breast source is CoFID `18-` code; basmati yield between 2.5 and 3.2; chicken-breast yield between 0.65 and 0.8; milk has no yield (Review Focus 3); 4P+4C+9F within 15% of kcal for every food with carbBasis available or by-difference; when raw files exist, re-running the import gives identical JSON.
- [ ] Step 2: run → FAIL. Step 3: implement. Step 4: run → PASS; also existing recipe tests still ≥ 3 on target.
- [ ] Step 5: commit (generated JSON, map, script; not raw files).

### Task 4: Fitter properties

**Files:** Test `tests/fit.property.test.ts`; add dev dep `fast-check`.

- [ ] Step 1: properties over random vars (1–4), bounds, steps, targets: each result within [min, max]; each a multiple of `step` after the recipe rounding path (`finishRecipe`); never above available grams; result totals equal the sum of `macrosFor` of the parts (±0.01); fit error never worse than the starting grams.
- [ ] Step 2: run; any failure → systematic-debugging, fix in `shared/fit.ts`/`shared/recipes.ts`; commit.

### Task 5: Remembered corrections

**Files:**
- Modify: `shared/receipt.ts` (`parseLines(input, source, learned?: Learned)`; `type Learned = Record<string, string | "not-food">` keyed by `lineKey(raw)`: lowercase line with prices, sizes and digits removed)
- Create: `src/learned.ts` (`getLearned(): Learned`, `remember(raw: string, foodId: string | "not-food"): void`, localStorage key `pantry-macros:learned:v1`)
- Modify: `src/screens/Pantry.tsx` EditSheet and Scan review: on changing a receipt item's food or removing it, call `remember`
- Test: `tests/learned.test.ts`

- [ ] Step 1: tests: `lineKey("PRVNCL SCE 350G £1.10") === lineKey("PRVNCL SCE 350G £0.99")`; with `{[key]: "pasta-sauce"}` the line parses as that food, not uncertain, grams 350; with `"not-food"` it is dropped with why "you said not food" (Review Focus 2).
- [ ] Step 2–4: fail, implement, pass. Step 5: commit.

### Task 6: Hallmark critique, then the fewer-step scan flow

**Files:** `docs/superpowers/hallmark-critique-2026-12-16.md`; modify `src/scanFlow.ts`, `src/screens/Scan.tsx`, `src/ocr.ts` (progress callback), `src/ui.tsx` (UndoBar, Progress), `src/screens/Recipes.tsx`, `src/styles/app.css`; test `tests/autoadd.test.ts`.

**Interfaces:** `splitConfident(items: InventoryItem[]): { sure: InventoryItem[]; check: InventoryItem[] }` in `shared/receipt.ts`. Sure = `foodId` set, amount known, not `uncertain`. `readText(image, onProgress?: (p: number) => void)`.

- [ ] Step 1: run Hallmark critique on the current UI (screens at 390×844 light/dark); write findings before changing anything.
- [ ] Step 2: tests: `splitConfident` keeps an unknown abbreviation in `check` (Review Focus 1); undo of an auto-add removes exactly the added ids even after one was edited (Review Focus 4) via `applyUndo(inventory, addedIds)`.
- [ ] Step 3: implement: photo → real progress (Tesseract events) → sure items go straight into the pantry with an undo bar ("Added 18 · Undo"), doubtful lines in a "Check 1" card on Scan; after a receipt, open Recipes. Undo replaces confirm for remove/discard. Haptic helper (iOS switch) guarded.
- [ ] Step 4: Hallmark slop test passes; `npm test` passes. Step 5: commit.

### Task 7: WebKit verification and report

**Files:** modify `tests/e2e/flow.mjs` (engine flag `--engine webkit`, text size 200%, axe-core), `eval/measure-ui.mjs`; write `docs/superpowers/report-2026-12-16.md`.

- [ ] Step 1: e2e in WebKit iPhone 13 and 430×932, light/dark, 200% text: no overflow (Review Focus 5), inputs ≥ 16 px, zero axe violations.
- [ ] Step 2: score the held-out split once (photo layer); list every remaining mistake.
- [ ] Step 3: final T1–T5 numbers vs baseline; two recipes with raw and cooked weights to weigh; a 3–5 person timing script.
- [ ] Step 4: requesting-code-review on the branch; address findings; verification-before-completion; commit and push.
