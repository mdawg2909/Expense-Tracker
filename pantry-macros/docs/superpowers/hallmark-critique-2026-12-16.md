# Pantry Macros: Hallmark critique of the current UI, 16 December 2026

Written before any front-end change in this pass, on the build at commit
5152e54. Sources: the WebKit screenshots in `screens/before/` (iPhone 13
settings, 390×844 and 430×932, light, dark, 200% text), Hallmark's linter
(`sloplint --scope app --render --before`), axe-core, and a read of
`src/screens/*.tsx`, `src/scanFlow.ts` and `src/styles/app.css`.

## The read

- **What it is for.** One person, home from the gym, deciding what to cook in
  under a minute. The one action: get from "this is what I bought" to a recipe
  that hits the target.
- **What works and stays.** The macro readout: a nutrition-facts panel with
  the energy figure set huge, heavy rules, grams in tabular figures. It is the
  one memorable thing and it is honest. The Dose palette holds contrast in
  both modes (every text pair 5.3:1 or more). Bottom sheets for detail. The
  five-tab shell.
- **What reads as generated.** A "stamp" badge saying *On target* on every
  card of a list already headed *On target (8)*. A coloured band across the
  top of every recipe card that carries no meaning the user can read.
  Monospace used as decoration on labels (*30 min*, the stamp text), not only
  on the receipt lines it was meant for.
- **What is broken.** Large text, the scan flow's step count, private
  browsing, and thumb reach. Detail below.

## Linter

`sloplint`: 0 FAIL, 0 WARN, 2 answered, 10 dismissed (the same as at the last
build). The Floor holds. Everything below is a judged finding the linter
cannot see.

## Findings, worst first

### Broken

1. **200% text overflows three screens** (`390-text200-*.jpg`). *Take a
   photo* and *Type or paste* are cut off at the right edge; the tab bar
   labels run into each other ("RecipesPantry", "Shoppi"); in the readout,
   *Carbohydrate* is drawn on top of *73 g* (`src/screens/Recipes.tsx`
   readout grid, fixed tracks). The starting figures reported "no overflow"
   because `overflow-x: clip` on `html` and `body` keeps `scrollWidth` equal
   to the viewport: the measurement was wrong, not the page. Corrected in
   the baseline; the checker now looks at every element's right edge.
2. **The scan is four taps and a confirm step.** Photo, shutter, then a
   review list of 19 pre-ticked rows and *Add 19 and see recipes*, then the
   recipe. The 18 items the reader is sure of are asked about exactly like
   the one it is not. The doubtful one (*PRVNCL SCE*) is not singled out on
   the review screen; it only shows up later in Pantry under *Check these*.
3. **Nothing moves while a photo is read.** The job row says *Reading the
   text on your phone…* for 1 to 4 seconds with no progress
   (`src/scanFlow.ts` readJob). Tesseract reports progress events; the app
   drops them.
4. **Private Browsing refuses every photo.** WebKit will not store a Blob in
   IndexedDB in a private window, so each photo fails with "could not be
   loaded from the phone's storage" (`src/photos.ts` putPhoto).
5. **axe: 16 violations, one rule.** `label-content-name-mismatch` on the
   readout button: its accessible name does not start with the text it
   shows, so Voice Control's "tap 800 kcal" fails.
6. **A footnote that is no longer true.** Recipes ends with "Macros are
   estimates from USDA FoodData Central and Open Food Facts"; since the
   nutrition rebuild they come from CoFID 2021 and FDC SR Legacy, named per
   food in the recipe sheet (`src/screens/Recipes.tsx`).
7. **Confirm instead of undo.** *Discard* throws a whole review away with no
   way back; removing a pantry item is final.

### Reach and layout

8. **The main action sits at the top of the screen.** *Take a photo* is in
   the top fifth at 844 px, the hardest place to reach one-handed, and
   *Add item* in Pantry is in the top-right corner, the hardest of all.
9. **Content shows through the tab bar.** The bar is translucent; list rows
   and the floating review buttons pass under it and are legible through it
   ("Mature cheddar", "40" behind *Shopping*). Two layers of text at once.
10. **The floating review bar covers the list it confirms.** The last rows
   sit under *Discard* / *Add 19* and the tab bar together.
11. **Three equal buttons and a three-line paragraph open Scan.** The
    paragraph explains the reader instead of helping the photo.

### Generated tells (gates 63, 64, 69)

12. **The echo (69).** *On target* is said by the list head and again by a
    62 px stamp on every card. Say it once; mark only the exceptions.
13. **Decoration bands.** The coloured top edge of each recipe card
    (green, blue, brown) is picked by the card's position in the list
    (`.label:nth-child(7n + …)` in `app.css`): it looks like a key and
    means nothing.
14. **Mono as costume (64).** *30 min* and the stamp text are set in the
    receipt mono. Mono belongs to what is literally a receipt line.
15. **Raw receipt text under every review row.** Useful when the reader is
    unsure; noise when it is sure. 19 grey mono lines double the review's
    length.

### Not audited

- The recipe sheet: the measuring script's tap landed on the readout, not a
  card, so `4-recipe.jpg` repeats the list. Fixed in the checker for the
  after pass.

## What the redesign does (depth: full, app screens; the Dose system stays)

- Sure items go straight into the pantry as they are read, with one undo:
  *Added 18 items* and an *Undo* button. No review list for them.
- Doubtful lines get their own card on Scan, *Check 1*, each with the raw
  receipt line, *Fix*, and *Not food* (which is remembered). Photos that are
  soft but readable send everything to that card instead of adding it.
- Real progress: a bar driven by Tesseract's own events.
- After a receipt, Recipes opens.
- The scan actions move to the bottom, above the tab bar; Pantry's add
  button moves there too.
- A solid tab bar; content never shows through it.
- The readout and the recipe cards reflow at large text sizes.
- *On target* is said once; cards mark only *Over* or *Under*.
- Mono only on receipt lines. Bands removed.
- Photos stored as bytes, so Private Browsing works.
- Haptics where Safari has them (the iOS 18 switch trick), guarded, and
  never the only signal.
