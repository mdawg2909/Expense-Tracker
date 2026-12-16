# Pantry Macros, deeper: design

## Intent

One gym-going person in the UK photographs a supermarket receipt and, within a
minute, picks a dinner that hits their macros. The app already has every
feature it needs. This work makes it *right* and *effortless*, not bigger:
measured reading accuracy, nutrition traceable to official UK and US data,
cooked weights you can check on a kitchen scale, and a scan flow with fewer
steps.

## Targets (set before any change; measured at start and end)

| # | Target | How it is measured |
|---|--------|--------------------|
| T1 | Shutter to a confirmed pantry in under 10 s | WebKit, iPhone 13 profile, timed from file set to pantry updated. Desktop CPU, so a proxy for the phone |
| T2 | ≥ 95% of food lines right (food, amount, unit) with no typing | Receipt test set, **held-out** third, photo pipeline (Tesseract + parser) |
| T3 | Open app to recipe chosen in under 60 s, ≤ 3 taps from a fresh scan | Scripted tap count; the timed human test is for real testers |
| T4 | Every macro traceable to a source row | Test: each food has `source.db`, `source.code`, and the numbers equal the source file's |
| T5 | Accessible on the target engine | WebKit at 390×844 and 430×932, light and dark, 200% text: no overflow, inputs ≥ 16 px, zero axe-core violations, every control named |

## Goals

- A labelled receipt test set in seven UK chain layouts (Tesco, Sainsbury's,
  Asda, Aldi, Lidl, M&S, Co-op), photographed with realistic faults (tilt,
  blur, curl, fade, shadow, noise, JPEG), a held-out third never used for
  tuning, and a scorer that fails CI when accuracy drops.
- Nutrition rebuilt by script from the raw CoFID 2021 workbook (UK, primary)
  and USDA FoodData Central SR Legacy / Foundation CSVs (fallback), each food
  carrying its source code. Cooked weight per food from CoFID's raw and
  cooked pairs.
- Property-based tests for the portion fitter.
- Corrections remembered on the phone: once you fix a misread, the same line
  reads right next time.
- Front end redesigned after a Hallmark critique, around fewer steps: items
  appear as the reader works; confident lines go straight in; only doubtful
  lines ask; undo replaces confirm.

## Non-goals

No new features, screens, accounts or sync. No publishing or deploying. No
change to the macro presets or recipe templates beyond cooked weights.

## Anti-goals (would be failure even if it "works")

- A test set the parser was tuned on (circular). The generator's abbreviations
  are written independently of the parser's abbreviation table, and the
  held-out third is scored only at the end.
- Fake progress: any progress shown must come from the reader's real progress.
- Mixing carbohydrate definitions silently (CoFID excludes fibre, USDA
  includes it). Each food records which.
- Auto-adding a wrong item without a visible way back.

## Constraints

- iPhone Safari, Home Screen web app, on-device storage only, photos deleted
  after reading, no keys in the client (unchanged).
- Real receipt photos are not available yet: the set is synthetic, with a
  folder ready for real ones (`data/receipts/real/`) that the scorer picks up.
- Real iPhone timing is not available: WebKit on a desktop CPU is the proxy.
- Raw source files are large and licensed for reuse (CoFID: Open Government
  Licence; FDC: public domain). They stay out of git; their SHA-256 sums,
  the import script and the generated table are committed.

## Approaches considered

**Test set**: (a) hand-made photos only: realistic but few and slow; (b)
generated receipts rendered and degraded in the browser: many, labelled
exactly, layout-faithful, but synthetic; (c) generated plus a real-photo
folder. **Chosen: (c)**: synthetic gives a reliable regression gate now;
real photos slot in without code changes.

**Nutrition**: (a) keep the hand table, add source notes: cheapest, not
traceable; (b) live API lookups: depends on keys and network; (c) import
script from raw files into a generated table. **Chosen: (c)**.

**Cooked weights**: (a) fixed yield table from memory: untraceable; (b)
derived from CoFID raw/cooked pairs (protein retention for meat and fish,
dry-matter retention for grains, pulses and vegetables). **Chosen: (b)**.

**Fewer steps**: (a) keep the review screen, make it faster; (b) auto-add
confident items with an undo bar, show only doubtful lines. **Chosen: (b)**.

## Decided calls (mine, open to change)

- Confidence for auto-add: the line matched a known food with a readable
  amount and no OCR correction. Anything guessed is held for a tap.
- Haptics: Safari has no vibration API; a light tap through iOS's switch
  control where supported, nothing elsewhere. Unverified on a device.
- Timing proxy: WebKit on this machine's CPU, reported as such.

## Left to the builder

Exact chain layouts, degradation ranges, thresholds that keep the CI gate
stable, the visual design within Hallmark's theme (Dose).
