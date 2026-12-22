// End-to-end check: fixture receipt -> pantry -> recipes, at both iPhone sizes, with the phone in light and dark mode (the app stays light),
// at 100% and 200% text, with reduced motion; then undo, "not food" remembered, and the failure paths.
// Usage: node tests/e2e/flow.mjs [baseUrl] [outDir] [--engine webkit|chromium] [--device "iPhone 15"] [--sizes 390x844,430x932] [--part screens|flows|day]
import { readFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { layoutProblems } from "./layout.mjs";
const require = createRequire(import.meta.url);
let pw;
try { pw = require("playwright"); } catch { pw = await import(process.env.PLAYWRIGHT_PATH ?? "/opt/node22/lib/node_modules/playwright/index.mjs"); }

const flag = (n, d) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : d);
const engine = flag("--engine", "chromium");
const device = flag("--device", null);
const sizes = flag("--sizes", "390x844,430x932").split(",").map((s) => s.split("x").map(Number));
const part = flag("--part", "all"); // "screens", "flows" or "day", to run the parts side by side
const flagValues = new Set([engine, device, part, flag("--sizes", null)]);
const args = process.argv.slice(2).filter((a) => !a.startsWith("--") && !flagValues.has(a));
const base = args[0] ?? "http://localhost:5173";
const out = args[1] ?? "screens";
mkdirSync(out, { recursive: true });
const receipt = readFileSync(new URL("../../fixtures/uk-receipt.txt", import.meta.url), "utf8");
const browser = await pw[engine].launch();
const failures = [];
const state = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("pantry-macros:v1") ?? "{}"));
const ctxFor = (w, h, scheme, extra = {}) =>
  browser.newContext({ ...(device ? pw.devices[device] : { deviceScaleFactor: 1 }), viewport: { width: w, height: h }, screen: { width: w, height: h }, colorScheme: scheme, hasTouch: true, ...(engine === "chromium" ? { isMobile: true } : {}), ...extra });

for (const [w, h] of part === "flows" || part === "day" ? [] : sizes) {
  for (const scheme of ["light", "dark"]) {
    for (const text of [100, 200]) {
      const ctx = await ctxFor(w, h, scheme, { reducedMotion: text === 200 ? "reduce" : "no-preference" });
      const page = await ctx.newPage();
      const tag = `${w}-${scheme}-${text}%`;
      console.error(`pass ${tag}`);
      page.on("pageerror", (e) => failures.push(`${tag}: page error ${e.message}`));
      if (text !== 100) await page.addInitScript((t) => document.addEventListener("DOMContentLoaded", () => (document.documentElement.style.fontSize = `${t}%`)), text);
      await page.goto(base + "/");
      const check = async (where) => {
        for (const f of await layoutProblems(page)) failures.push(`${tag} ${where}: ${f}`);
        const small = await page.evaluate(() => [...document.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea, select")].filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16).length);
        if (small) failures.push(`${tag} ${where}: ${small} inputs under 16px (iOS zooms)`);
        if (text === 200) {
          // reduced motion: nothing animates or transitions for longer than an instant
          const moving = await page.evaluate(() => document.getAnimations().filter((a) => (a.effect?.getTiming().duration ?? 0) > 1).length);
          if (moving) failures.push(`${tag} ${where}: ${moving} animations run under reduced motion`);
        }
      };
      const shoot = (name) => text === 100 && page.screenshot({ path: `${out}/${tag}-${name}.png` });
      // The app opens on Today, with one dish to cook, and stays light even when the phone is in dark mode.
      await page.getByRole("heading", { name: "Today", level: 1 }).waitFor({ timeout: 5000 }).catch(() => failures.push(`${tag}: the app does not open on Today`));
      if ((await page.locator(".pick__title").count()) !== 1) failures.push(`${tag}: Today does not offer a dish`);
      // with nothing in, scanning is the main action, and the only filled button
      const primary = await page.locator(".screen .btn--primary").allInnerTexts();
      if (primary.length !== 1 || primary[0].trim() !== "Scan a receipt") failures.push(`${tag}: first open leads with ${primary.join(", ") || "nothing"}, not Scan a receipt`);
      await shoot("0-today");
      await check("today empty");
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      const light = await page.evaluate((c) => { const el = document.createElement("canvas").getContext("2d"); el.fillStyle = c; el.fillRect(0, 0, 1, 1); const [r, g, b] = el.getImageData(0, 0, 1, 1).data; return (r + g + b) / 3; }, bg);
      if (light < 200) failures.push(`${tag}: the page is not light (background ${bg})`);
      await page.goto(base + "/#recipes");
      await page.getByRole("heading", { name: "Recipes", level: 1 }).waitFor();
      // Recipes are grouped by cuisine, and one tap narrows the list to a cuisine.
      const cuisines = page.getByLabel("Cuisine", { exact: true });
      if (!(await cuisines.count())) failures.push(`${tag}: no cuisine choices on Recipes`);
      if (await page.getByRole("radiogroup", { name: "Macro preset" }).count()) failures.push(`${tag}: the macro presets still sit above the recipes`);
      else {
        const headsAll = await page.locator(".cuisine").count();
        if (headsAll < 8) failures.push(`${tag}: only ${headsAll} cuisine sections`);
        await cuisines.selectOption("Indian");
        const heads = await page.locator(".cuisine .list-head span:first-child").allInnerTexts();
        if (heads.length !== 1 || heads[0] !== "Indian") failures.push(`${tag}: picking Indian shows ${heads.join(", ")}`);
        await shoot("0-recipes-indian");
        await check("recipes by cuisine");
        await cuisines.selectOption("");
      }
      await page.goto(base + "/#scan");
      await shoot("1-scan-empty");
      await check("scan empty");

      // Tap 1: type a list. Paste the receipt; sure items go straight in and Recipes opens.
      await page.getByRole("button", { name: "Type a list" }).click();
      // the sheet puts the cursor in the box, so typing starts at once
      await page.waitForFunction(() => document.activeElement?.tagName === "TEXTAREA", null, { timeout: 2000 }).catch(() => failures.push(`${tag}: the list box is not focused when the sheet opens`));
      await page.locator("textarea").fill(receipt);
      await check("type sheet");
      await page.getByRole("button", { name: "Add to pantry" }).click();
      await page.getByRole("heading", { name: "Recipes", level: 1 }).waitFor();
      await page.locator(".undo").waitFor();
      const st = await state(page);
      if (st.inventory.length !== 18) failures.push(`${tag}: ${st.inventory.length} items went straight in, expected 18`);
      if (st.check.length !== 1 || !/PRVNCL/.test(st.check[0].raw)) failures.push(`${tag}: the doubtful line did not wait on Scan`);
      await shoot("2-recipes-added");
      await check("recipes");
      if (text === 100) {
        // two whole recipes fit between the controls and the tab bar
        const second = await page.locator(".label").nth(1).boundingBox();
        if (!second || second.y + second.height > h - 58) failures.push(`${tag}: the second recipe ends at ${Math.round(second ? second.y + second.height : -1)}, below the tab bar`);
      }
      const lead = await page.locator(".label__title").first().innerText();
      if (!/chicken/i.test(lead)) failures.push(`${tag}: with chicken in, the list leads with ${lead}`);
      const onTarget = Number(await page.locator(".list-head").first().locator(".list-head__count").textContent());
      if (onTarget < 3) failures.push(`${tag}: only ${onTarget} recipes on target`);

      // Tap 2: open a recipe, step servings, cook mode.
      await page.locator(".label__hit").first().click();
      await page.getByRole("dialog").waitFor();
      await page.waitForTimeout(text === 200 ? 50 : 500);
      await page.getByRole("button", { name: "More: Servings" }).click();
      await shoot("3-recipe");
      await check("recipe sheet");
      await page.getByRole("button", { name: "Start cooking" }).click();
      await shoot("4-cook");
      await check("cook");
      await page.getByRole("button", { name: "Leave cook mode" }).click();
      await page.getByRole("button", { name: "Close" }).last().click();

      // Targets sheet: a number that cannot fit the calories is held to one that does, and says so.
      await page.locator(".readout--button").click({ position: { x: 100, y: 12 } });
      await page.locator(".field", { hasText: "Protein" }).locator("input").fill("5000");
      await page.locator("#targets-sum.alert").waitFor();
      await page.getByRole("button", { name: "Done" }).click();
      await page.getByText(/^Protein set to 270 g/).waitFor({ timeout: 3000 }).catch(() => failures.push(`${tag}: a protein target past the limit is not held at 270 g`));
      await shoot("5-targets");
      await check("targets");
      const v = (await state(page)).targets.values;
      if (Math.abs(v.protein * 4 + v.carbs * 4 + v.fat * 9 - v.kcal) > 5 || v.kcal !== 2400) failures.push(`${tag}: targets do not add up: ${JSON.stringify(v)}`);
      await page.waitForTimeout(650);
      await page.getByRole("button", { name: "Done" }).click();
      await page.getByRole("dialog").waitFor({ state: "detached", timeout: 3000 }).catch(() => failures.push(`${tag}: Targets does not close`));

      // a new tab starts at its top, not at the last tab's scroll position
      await page.waitForFunction(() => (scrollTo(0, 400), scrollY > 300));
      await page.getByRole("link", { name: /^Pantry/ }).click();
      await page.getByRole("heading", { name: "Pantry", level: 1 }).waitFor();
      if (await page.evaluate(() => scrollY) > 0) failures.push(`${tag}: Pantry opened part way down the page`);
      await page.goto(base + "/#scan");
      await page.getByRole("heading", { name: "Check" }).waitFor();
      // the scan says what it did, and leads on to cooking
      if (!(await page.getByRole("heading", { name: "18 items added" }).count())) failures.push(`${tag}: Scan does not say what went into the pantry`);
      const next = await page.locator(".screen .btn--primary").allInnerTexts();
      if (next.length !== 1 || next[0].trim() !== "See meals you can make") failures.push(`${tag}: after a scan the main action is ${next.join(", ")}`);
      await shoot("6-scan-check");
      await check("scan with a line to check");
      await page.goto(base + "/#pantry");
      await shoot("7-pantry");
      await check("pantry");
      await page.goto(base + "/#shop");
      await check("shop");
      await ctx.close();
    }
  }
}

if (part !== "screens") {
// Undo and "not food": changes happen at once and can be taken back; a correction sticks.
if (part !== "day") {
  const ctx = await ctxFor(390, 844, "light");
  const page = await ctx.newPage();
  await page.goto(base + "/#scan");
  await page.getByRole("button", { name: "Type a list" }).click();
  await page.locator("textarea").fill(receipt);
  await page.getByRole("button", { name: "Add to pantry" }).click();
  // every cuisine leads with chicken too, when a chicken dish needs no bigger a shop
  await page.getByRole("button", { name: "All recipes" }).click();
  const british = await page.locator(".cuisine", { has: page.getByRole("heading", { name: /^British/ }) }).locator(".label__title").first().innerText();
  if (!/chicken/i.test(british)) failures.push(`All: British leads with ${british}`);
  await page.getByRole("button", { name: "Undo" }).click();
  const after = await state(page);
  if (after.inventory.length !== 0) failures.push(`undo left ${after.inventory.length} items in the pantry`);
  await page.goto(base + "/#scan");
  if (await page.getByRole("heading", { name: /items added/ }).count()) failures.push("Scan still says items were added after an undo");
  // Skip takes a line off once; it is read again next time
  await page.getByRole("button", { name: "Skip" }).click();
  if ((await state(page)).check.length !== 0) failures.push("skip did not take the line off the Check card");
  await page.getByRole("button", { name: "Type a list" }).click();
  await page.locator("textarea").fill(receipt);
  await page.getByRole("button", { name: "Add to pantry" }).click();
  // Skip's own undo bar is still up, so wait for the scan itself
  const back = await page.waitForFunction(() => (JSON.parse(localStorage.getItem("pantry-macros:v1") ?? "{}").check ?? []).length === 1, null, { timeout: 8000 }).then(() => true, () => false);
  if (!back) failures.push("a skipped line was remembered as not food");
  await page.getByRole("button", { name: "Undo" }).click();
  await page.goto(base + "/#scan");
  // Not food lives behind Fix, and says it sticks
  await page.getByRole("button", { name: "Fix" }).click();
  await page.getByRole("button", { name: "Not food" }).click();
  if ((await state(page)).check.length !== 0) failures.push("not food did not take the line off the Check card");
  await page.getByRole("button", { name: "Type a list" }).click();
  await page.locator("textarea").fill(receipt);
  await page.getByRole("button", { name: "Add to pantry" }).click();
  await page.locator(".undo").waitFor();
  const again = await state(page);
  if (again.check.length !== 0) failures.push("a line marked not food came back to be checked");
  if (again.inventory.length !== 18) failures.push(`the second scan added ${again.inventory.length} items, expected 18`);
  // the left-out list shows only what was left out as not food, and each can be added back
  await page.goto(base + "/#scan");
  await page.locator("details.sources summary").click();
  const leftOut = await page.locator("details.sources li").allInnerTexts();
  if (leftOut.some((l) => /TOTAL|VISA|TESCO/i.test(l))) failures.push(`the left-out list shows till lines: ${leftOut.join(" | ")}`);
  await page.locator("details.sources li", { hasText: "PRVNCL" }).getByRole("button", { name: "Add back" }).click();
  if (!(await state(page)).check.some((i) => /PRVNCL/.test(i.raw ?? ""))) failures.push("add back did not put the line on the Check card");
  if (Object.values(await page.evaluate(() => JSON.parse(localStorage.getItem("pantry-macros:learned:v1") ?? "{}"))).includes("not-food")) failures.push("add back left the line remembered as not food");
  // a slow nutrition lookup must not wipe a list typed meanwhile
  await page.route("**/api/pantry", async (route) => { await new Promise((r) => setTimeout(r, 1500)); await route.continue(); });
  await page.goto(base + "/#scan");
  await page.getByRole("button", { name: "Type a list" }).click();
  await page.locator("textarea").fill("MYSTERY ITEM 1.00\nchicken breast 500g");
  await page.getByRole("button", { name: "Add to pantry" }).click();
  // straight back in, no reload: the first list is still being looked up
  await page.getByRole("button", { name: "Type a list" }).click();
  await page.locator("textarea").fill("6 eggs");
  await page.waitForTimeout(2500);
  if ((await page.locator("textarea").inputValue()) !== "6 eggs") failures.push("a list typed while the last one was still being added was wiped");
  await page.getByRole("button", { name: "Close" }).last().click();
  await page.unroute("**/api/pantry");
  // removing from the pantry is undone the same way
  await page.goto(base + "/#pantry");
  await page.getByRole("button", { name: /^Chicken breast/ }).click();
  await page.getByRole("button", { name: "Remove" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  if (!(await state(page)).inventory.some((i) => i.foodId === "chicken-breast")) failures.push("undo did not bring back a removed item");
  // several at once: pick two, then all, each undone in one tap
  const whole = JSON.stringify((await state(page)).inventory);
  const count = JSON.parse(whole).length;
  await page.getByRole("button", { name: "Select", exact: true }).click();
  if (!(await page.getByRole("button", { name: /^Remove/ }).isDisabled())) failures.push("Remove can be tapped with nothing selected");
  await page.locator(".row input[type=checkbox]").nth(0).click();
  await page.locator(".row input[type=checkbox]").nth(2).click();
  for (const f of await layoutProblems(page)) failures.push(`pantry select: ${f}`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/390-light-13-select.png` });
  await page.getByRole("button", { name: "Remove 2" }).click();
  if ((await state(page)).inventory.length !== count - 2) failures.push("removing two selected items did not remove two");
  if (await page.locator(".row input[type=checkbox]").count()) failures.push("the pantry is still selecting after a removal");
  await page.getByRole("button", { name: "Undo" }).click();
  if (JSON.stringify((await state(page)).inventory) !== whole) failures.push("undo did not put the two back in place");
  await page.getByRole("button", { name: "Select", exact: true }).click();
  await page.getByRole("button", { name: "Select all" }).click();
  await page.getByRole("button", { name: `Freeze ${count}` }).click();
  if (!(await state(page)).inventory.every((i) => i.frozen)) failures.push("freezing everything selected did not freeze it");
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Select", exact: true }).click();
  await page.getByRole("button", { name: "Select all" }).click();
  await page.getByRole("button", { name: `Remove ${count}` }).click();
  if ((await state(page)).inventory.length) failures.push("Select all and Remove left items behind");
  await page.getByRole("button", { name: "Undo" }).click();
  if (JSON.stringify((await state(page)).inventory) !== whole) failures.push("undo did not bring the whole pantry back");
  await ctx.close();
}

// Spices are named, and a cooked meal comes off the pantry.
if (part !== "day") {
  const ctx = await ctxFor(390, 844, "light");
  const page = await ctx.newPage();
  const livetext = readFileSync(new URL("../../fixtures/lidl-livetext.txt", import.meta.url), "utf8");
  await page.goto(base + "/#scan");
  await page.getByRole("button", { name: "Type a list" }).click();
  await page.locator("textarea").fill(livetext); // names and prices on separate lines, as iPhone Live Text pastes them
  await page.getByRole("button", { name: "Add to pantry" }).click();
  await page.locator(".undo").waitFor();
  const before = await state(page);
  if (before.inventory.length !== 12 || before.check.length) failures.push(`Live Text paste gave ${before.inventory.length} items and ${before.check.length} to check, expected 12 and 0`);
  await page.getByRole("button", { name: "Search and filter" }).click();
  await page.locator("#find-q").fill("keema");
  await page.locator(".label__hit").first().click();
  const sheet = page.getByRole("dialog");
  const body = await sheet.innerText();
  if (!/Garam masala/.test(body) || !/tsp/.test(body) || /Dried spices/.test(body.split("Where the numbers")[0])) failures.push("the recipe does not name its spices with spoon amounts");
  await page.waitForTimeout(400);
  await page.locator(".ingredients").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${out}/390-light-10-spices.png` });
  await page.getByRole("button", { name: "Start cooking" }).click();
  await page.getByRole("button", { name: "Finished cooking" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  if ((await state(page)).diary.length !== 1) failures.push("cooking did not log what you ate");
  const g = (s, id) => s.inventory.filter((i) => i.foodId === id).reduce((a, i) => a + i.grams, 0);
  if (!(g(await state(page), "beef-mince-10") < g(before, "beef-mince-10"))) failures.push("cooking did not take the mince off the pantry");
  await page.getByRole("button", { name: "Undo" }).click();
  if (g(await state(page), "beef-mince-10") !== g(before, "beef-mince-10")) failures.push("undo did not put the cooked food back");
  if ((await state(page)).diary.length) failures.push("undo left the meal in the diary");
  await ctx.close();
}

// Failure path: a blurry photo and an unreachable reader keep photos and edits, and say how to fix it.
if (part !== "day") {
  const make = async (blur) => {
    const p = await browser.newPage({ viewport: { width: 600, height: 900 } });
    await p.setContent(`<pre style="font:22px monospace;padding:30px;margin:0;background:#fff;filter:blur(${blur}px)">${receipt.replace(/</g, "&lt;")}</pre>`);
    const buf = await p.screenshot({ type: "jpeg", quality: 90 });
    await p.close();
    return buf;
  };
  const sharp = await make(0);
  const blurry = await make(6);
  // a "fridge shelf": sharp shapes, no words
  const fridge = await (async () => {
    const p = await browser.newPage({ viewport: { width: 600, height: 900 } });
    await p.setContent(`<body style="margin:0;background:#dfe6e9">${Array.from({ length: 24 }, (_, i) => `<div style="position:absolute;left:${(i % 6) * 100 + 10}px;top:${Math.floor(i / 6) * 220 + 20}px;width:80px;height:${120 + (i % 3) * 30}px;border:4px solid #222;border-radius:12px;background:hsl(${i * 37},70%,55%)"></div>`).join("")}</body>`);
    const buf = await p.screenshot({ type: "jpeg", quality: 90 });
    await p.close();
    return buf;
  })();

  // Free path: a receipt photo is read on the phone, no AI anywhere; progress is shown while it reads
  {
    const ctx = await ctxFor(390, 844, "light");
    const page = await ctx.newPage();
    await page.route("**/api/pantry", (route) => (route.request().postDataJSON().image ? route.abort() : route.continue()));
    await page.goto(base + "/#scan");
    await page.locator("input[type=file][multiple]").setInputFiles({ name: "receipt.jpg", mimeType: "image/jpeg", buffer: sharp });
    const seen = new Set();
    for (let i = 0; i < 400 && !(await state(page)).inventory?.length; i++) {
      const v = await page.locator("[role=progressbar]").getAttribute("aria-valuenow", { timeout: 50 }).catch(() => null);
      if (v != null) seen.add(Number(v));
      await page.waitForTimeout(25);
    }
    if (![...seen].some((v) => v > 0 && v < 100)) failures.push(`no progress shown while reading (saw ${[...seen].join(", ") || "nothing"})`);
    const inv = (await state(page)).inventory ?? [];
    for (const food of ["chicken-breast", "basmati-rice", "broccoli", "bananas"]) if (!inv.some((i) => i.foodId === food)) failures.push(`receipt photo read on the phone is missing ${food}`);
    if ((await page.locator(".job").count()) !== 0) failures.push("a read photo was kept");
    await ctx.close();
  }
  const ctx = await ctxFor(390, 844, "light");
  const page = await ctx.newPage();
  // a server with an AI that is failing: photos the phone cannot read as text go to it
  await page.route("**/api/pantry", (route) => {
    const body = route.request().postDataJSON();
    if (body.action === "status") return route.fulfill({ status: 200, contentType: "application/json", body: '{"ai":true}' });
    if (body.image) return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: { code: "llm_unavailable", message: "The photo reader is busy.", fix: "Your photo is kept. Wait a minute, then retry." } }) });
    return route.continue();
  });
  await page.goto(base + "/#pantry");
  await page.getByRole("button", { name: "Add an item" }).click();
  await page.locator(".sheet input.input").first().fill("chicken thighs");
  await page.locator(".sheet input[type=number]").fill("600");
  await page.getByRole("button", { name: "Save" }).click();
  await page.goto(base + "/#scan");
  await page.locator("input[type=file][multiple]").setInputFiles([
    { name: "fridge.jpg", mimeType: "image/jpeg", buffer: fridge },
    { name: "blurry.jpg", mimeType: "image/jpeg", buffer: blurry },
  ]);
  await page.locator(".job--failed").waitFor({ timeout: 120_000 });
  await page.locator(".job--blurry").waitFor();
  await page.screenshot({ path: `${out}/390-light-8-photo-errors.png` });
  const text = await page.locator(".jobs").innerText();
  if (!/busy/.test(text) || !/retry/i.test(text)) failures.push("failed photo does not say what broke and how to fix it");
  if (!/blurry/.test(text) || !/20 cm/.test(text)) failures.push("blurry photo is not flagged with a fix");
  await page.reload();
  await page.locator(".job").nth(1).waitFor();
  if ((await page.locator(".job").count()) !== 2) failures.push("photos were lost on reload");
  if ((await page.locator(".job__thumb img").count()) !== 2) failures.push("photo thumbnails were lost on reload");
  await page.goto(base + "/#pantry");
  await page.getByText("Chicken thighs").first().waitFor({ timeout: 5000 }).catch(() => failures.push("pantry edit was lost"));
  await ctx.close();
}

// Browse: every recipe can be seen with an empty pantry, and what it needs goes on the shopping list.
if (part !== "day") {
  const ctx = await ctxFor(390, 844, "light");
  const page = await ctx.newPage();
  await page.goto(base + "/#recipes");
  const all = page.getByRole("button", { name: "All recipes" });
  if ((await all.getAttribute("aria-pressed")) !== "true") failures.push("with an empty pantry, Recipes does not show all recipes");
  const total = Number((await page.locator("#cuisine option").first().innerText()).match(/\d+/)[0]);
  if (total < 200) failures.push(`browse offers ${total} recipes, expected 200 or more`);
  const tall = await page.evaluate(() => document.documentElement.scrollHeight / innerHeight);
  if (tall > 20) failures.push(`the browse page is ${Math.round(tall)} screens long`);
  const top = await page.locator(".label").first().boundingBox();
  if (!top || top.y + 60 > 844 - 58) failures.push(`the first recipe is below the fold (y ${Math.round(top?.y ?? -1)})`);
  await page.getByRole("button", { name: /^See all \d+ Indian/ }).click();
  if ((await page.locator(".label").count()) < 20) failures.push("See all does not show the whole cuisine");
  await page.getByLabel("Cuisine", { exact: true }).selectOption("");
  // search by dish and by ingredient, then by meal
  await page.getByRole("button", { name: "Search and filter" }).click();
  await page.locator("#find-q").fill("keema");
  const found = await page.locator(".label__title").allInnerTexts();
  if (!found.length || !found.every((t) => /keema/i.test(t))) failures.push(`searching keema shows ${found.join(", ") || "nothing"}`);
  await page.locator("#find-q").fill("zzz");
  await page.getByRole("button", { name: "Clear the search" }).click();
  await page.getByLabel("Meal or time").selectOption("breakfast");
  if ((await page.locator(".label").count()) < 5) failures.push("the breakfast filter shows too few recipes");
  await page.getByLabel("Meal or time").selectOption("any");
  for (const f of await layoutProblems(page)) failures.push(`browse: ${f}`);
  await page.locator(".label__hit").first().click();
  await page.getByRole("button", { name: /to the shopping list/ }).click();
  const shop = (await state(page)).shopping ?? [];
  if (shop.length < 2) failures.push(`adding a recipe's food put ${shop.length} items on the shopping list`);
  // the shop: amounts shown, ticked food goes into the pantry, and Undo brings the list back
  await page.goto(base + "/#shop");
  if ((await page.locator(".row__qty").count()) < 1) failures.push("the shopping list shows no amounts");
  await page.screenshot({ path: `${out}/390-light-9-shop.png` });
  await page.locator(".row__hit--check").first().click();
  await page.getByRole("button", { name: "Put in the pantry" }).click();
  let now = await state(page);
  if (now.inventory.length !== 1 || now.shopping.length !== shop.length - 1) failures.push("ticked food did not move to the pantry");
  await page.getByRole("button", { name: "Undo" }).click();
  now = await state(page);
  if (now.inventory.length !== 0 || now.shopping.length !== shop.length) failures.push("undo did not bring the shopping list back");
  // the list clears in one go too, ticked or not, and comes back
  await page.getByRole("button", { name: "Select", exact: true }).click();
  await page.getByRole("button", { name: "Select all" }).click();
  for (const f of await layoutProblems(page)) failures.push(`shopping select: ${f}`);
  await page.getByRole("button", { name: `Remove ${shop.length}` }).click();
  if ((await state(page)).shopping.length) failures.push("Select all and Remove left lines on the shopping list");
  await page.getByRole("button", { name: "Undo" }).click();
  if ((await state(page)).shopping.length !== shop.length) failures.push("undo did not bring the cleared list back");
  await ctx.close();
}

// Today: a week planned with one shop, a meal cooked for more than one, leftovers, a snack, a diet, and a backup.
for (const text of part === "flows" ? [] : [100, 200]) {
  const ctx = await ctxFor(390, 844, "light", { reducedMotion: text === 200 ? "reduce" : "no-preference", acceptDownloads: true });
  const page = await ctx.newPage();
  const at = `today ${text}%`;
  page.on("pageerror", (e) => failures.push(`${at}: page error ${e.message}`));
  await page.addInitScript(() => { navigator.canShare = undefined; });
  if (text !== 100) await page.addInitScript((t) => document.addEventListener("DOMContentLoaded", () => (document.documentElement.style.fontSize = `${t}%`)), text);
  const layout = async (where) => { for (const f of await layoutProblems(page)) failures.push(`${at} ${where}: ${f}`); };
  const settle = () => page.waitForTimeout(text === 200 ? 60 : 500);
  await page.goto(base + "/");
  if (text === 100) {
    const scan = await page.getByRole("button", { name: "Scan a receipt" }).or(page.getByRole("link", { name: "Scan a receipt" })).boundingBox();
    if (!scan || scan.y + scan.height > 844 - 58) failures.push(`${at}: the button to scan is below the fold`);
    // Type a list opens the list itself, not just the Scan tab
    await page.getByRole("link", { name: "Type a list" }).click();
    await page.getByRole("dialog", { name: "Type or paste a list" }).waitFor({ timeout: 3000 }).catch(() => failures.push(`${at}: Type a list on Today does not open the list`));
    await page.goto(base + "/?t#today");
  }
  const first = await page.locator(".pick__title").innerText();
  await page.getByRole("button", { name: "Another" }).click();
  if ((await page.locator(".pick__title").innerText()) === first) failures.push(`${at}: Another shows the same dish`);

  await page.getByRole("button", { name: "Plan the week" }).click();
  await page.getByRole("button", { name: "More: People" }).click();
  await settle();
  await layout("plan sheet");
  // pick two yourself, one of them a traybake, and have the other two filled in
  await page.getByRole("button", { name: "Pick dinners" }).click();
  const list = page.getByRole("list", { name: "Dinners" });
  const mine = [];
  const tick = async (n) => {
    mine.push(await list.locator(".row__name").nth(n).innerText());
    await list.locator("input").nth(n).click();
  };
  await tick(3);
  await page.getByLabel("Kind of dinner").selectOption("bakes");
  await page.getByRole("dialog").getByRole("button", { name: "High protein" }).click();
  if (!(await list.locator("input").count())) failures.push(`${at}: no high protein traybakes to pick`);
  else await tick(0);
  await settle();
  await layout("dinner picker");
  if (text === 100) await page.screenshot({ path: `${out}/390-light-16-picker.png` });
  await page.getByRole("button", { name: "Add 2 for me" }).click();
  let st = await state(page);
  if (mine.some((t, i) => st.plan?.meals[i]?.recipe.title !== t)) failures.push(`${at}: the week does not start with what was picked: ${mine.join(" / ")}`);
  if (st.plan?.meals.length !== 4 || new Set(st.plan.meals.map((m) => m.recipe.id)).size !== 4) failures.push(`${at}: the plan is not four different dinners`);
  await layout("planned week");
  await page.getByRole("button", { name: /^Add the shop/ }).click();
  st = await state(page);
  const listed = st.shopping.length;
  if (listed < 5) failures.push(`${at}: the plan put only ${listed} items on the list`);
  // a swap keeps the list in step with the plan
  await page.getByRole("button", { name: /^Swap / }).nth(1).click();
  await settle();
  await layout("swap a dinner");
  const wanted = await list.locator(".row__name").nth(2).innerText();
  await list.locator("button").nth(2).click();
  const swapped = await state(page);
  if (swapped.plan.meals[1].recipe.id === st.plan.meals[1].recipe.id) failures.push(`${at}: the swap kept the dish`);
  if (swapped.plan.meals[1].recipe.title !== wanted) failures.push(`${at}: the swap is not the dish that was tapped`);
  const on = new Set(swapped.shopping.flatMap((i) => i.recipes ?? []));
  if (on.has(st.plan.meals[1].recipe.title)) failures.push(`${at}: the swapped-out dish is still on the shopping list`);
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  if ((await state(page)).shopping.length) failures.push(`${at}: clearing the plan left its food on the list`);
  await page.getByRole("button", { name: "Undo" }).click();
  if ((await state(page)).plan?.meals.length !== 4) failures.push(`${at}: undo did not bring the plan back`);
  await page.getByRole("button", { name: "Add a dinner" }).click();
  await page.getByRole("button", { name: "Choose for me" }).click();
  if ((await state(page)).plan?.meals.length !== 5) failures.push(`${at}: Add a dinner did not add one`);
  await page.getByRole("button", { name: /^Swap / }).nth(4).click();
  await page.getByRole("button", { name: "Remove it" }).click();
  if ((await state(page)).plan?.meals.length !== 4) failures.push(`${at}: Remove it did not take the dinner off`);

  // quick meals: on Today, and as a view on Recipes, all 20 minutes or less
  await page.locator('a[href="#quick"]').click();
  await page.getByRole("button", { name: "Quick meals" }).waitFor();
  await settle();
  await layout("quick meals");
  const mins = (await page.locator(".label__top").allInnerTexts()).map((t) => Number(t.match(/(\d+) min/)?.[1]));
  if (mins.length < 8 || mins.some((m) => !(m <= 20))) failures.push(`${at}: quick meals take ${mins.join(", ")} minutes`);
  if (await page.getByRole("radio", { name: "Low carb" }).count()) failures.push(`${at}: Low carb is still offered`);
  const quickTitle = await page.locator(".label__title").first().innerText();
  await page.locator(".label__hit").first().click();
  if (!(await page.getByRole("dialog").innerText()).includes(quickTitle)) failures.push(`${at}: a quick meal opens the wrong recipe`);
  if (text === 100) { await page.getByRole("button", { name: "Close" }).last().click(); await settle(); await page.screenshot({ path: `${out}/390-light-12-quick.png` }); }
  // traybakes: a view of their own, one timer each, opened at enough for the days it keeps
  await page.goto(base + "/?tb#recipes");
  await page.getByRole("button", { name: "Traybakes" }).click();
  await settle();
  await layout("traybakes");
  const forget = page.getByRole("region", { name: "Set and forget" });
  if ((await forget.locator(".label").count()) < 6) failures.push(`${at}: too few set-and-forget traybakes`);
  if (text === 100) await page.screenshot({ path: `${out}/390-light-14-traybakes.png` });
  // what you feel like, within traybakes
  const protein = async () => (await page.locator(".label__macros .num").allInnerTexts()).filter((_, i) => i % 3 === 0).map((t) => parseInt(t, 10));
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const usual = await protein();
  await page.getByRole("button", { name: "High protein", exact: true }).click();
  await settle();
  const high = await protein();
  if (!high.length || mean(high) < mean(usual) + 4) failures.push(`${at}: High protein traybakes hold ${mean(high).toFixed(0)} g against ${mean(usual).toFixed(0)} g`);
  await layout("high protein traybakes");
  if (text === 100) await page.screenshot({ path: `${out}/390-light-17-feel.png` });
  await page.getByRole("button", { name: "High protein", exact: true }).click();
  await page.getByRole("button", { name: "Cheesy" }).click();
  const cheesy = await page.locator(".label").count();
  if (!cheesy || cheesy >= usual.length) failures.push(`${at}: Cheesy leaves ${cheesy} of ${usual.length} traybakes`);
  if (!/for Cheesy/.test(await page.locator(".feel__on").innerText())) failures.push(`${at}: the choices in use are not named`);
  await page.locator(".feel__on").getByRole("button", { name: "Clear" }).click();
  if ((await page.locator(".label").count()) !== usual.length) failures.push(`${at}: Clear does not bring the traybakes back`);
  await forget.locator(".label__hit").first().click();
  await settle();
  await layout("traybake recipe");
  const people = (await state(page)).people ?? 1;
  const made = Number(await page.getByRole("dialog").locator("[aria-label=Servings], .stepper").first().innerText().then((t) => t.match(/\d+/)?.[0]));
  if (made !== Math.min(8, people * 3)) failures.push(`${at}: a traybake opens at ${made} servings for ${people}`);
  if (!/two trays/.test(await page.getByRole("dialog").innerText())) failures.push(`${at}: a big traybake does not say to use two trays`);
  if ((await page.getByRole("dialog").locator(".method__time").count()) !== 1) failures.push(`${at}: a set-and-forget traybake has more than one timer`);
  if (text === 100) await page.screenshot({ path: `${out}/390-light-15-traybake.png` });
  await page.goto(base + "/?q#today");

  // cook tonight's dinner for two, on your own: one eaten, one left over
  const tops = await page.evaluate(() => ["pick-h", "week-h", "quick-h"].map((id) => document.getElementById(id)?.getBoundingClientRect().top ?? -1));
  if (!(tops[0] < tops[1] && tops[1] < tops[2])) failures.push(`${at}: Today does not run dish, week, quick meals (${tops.map(Math.round).join(", ")})`);
  await page.locator("[aria-labelledby=week-h] .week__hit").first().click();
  await settle();
  await layout("planned recipe");
  await page.getByRole("button", { name: "Start cooking" }).click();
  await page.locator(".cook__step input").first().click();
  await layout("cook mode part way");
  await page.getByRole("button", { name: "Finished cooking" }).click();
  await settle();
  await layout("how did it go");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  st = await state(page);
  if (st.diary.length !== 1 || st.leftovers[0]?.portions !== 1) failures.push(`${at}: cooking two gave ${st.diary.length} meals and ${st.leftovers[0]?.portions ?? 0} left over`);
  if (st.plan.meals.filter((m) => m.done).length !== 1) failures.push(`${at}: the cooked dinner is still planned`);
  await layout("leftovers");
  if (text === 100) await page.screenshot({ path: `${out}/390-light-11-today.png`, fullPage: true });
  await page.getByRole("button", { name: /^Eat one portion/ }).click();
  st = await state(page);
  if (st.diary.length !== 2 || st.leftovers.length) failures.push(`${at}: eating the leftovers was not logged`);

  const log = page.getByRole("button", { name: "Log food" });
  await page.evaluate(() => scrollTo(0, 0));
  const logAt = await log.boundingBox();
  if (!logAt || logAt.y > 300) failures.push(`${at}: Log food is not near the top of Today`);
  await log.click();
  await page.locator(".sheet input.input").fill("2 eggs, 1 banana, unicorn");
  await settle();
  await layout("snack sheet");
  if (!/unicorn/.test(await page.locator(".sheet .alert").innerText())) failures.push(`${at}: the snack sheet does not say what it could not count`);
  await page.locator(".sheet .toggle").click();
  await layout("snack numbers");
  await page.locator(".sheet .toggle").click();
  await page.getByRole("button", { name: "Log it" }).click();
  if ((await state(page)).diary.length !== 3) failures.push(`${at}: the snack was not logged`);

  await page.getByRole("button", { name: "Preferences" }).click();
  await page.getByRole("button", { name: "Vegetarian" }).click();
  await page.locator("#dislike").fill("mushrooms");
  await page.getByRole("button", { name: "Leave out" }).click();
  await settle();
  await layout("preferences");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save a backup" }).click()]);
  const backup = readFileSync(await file.path());
  await page.getByRole("button", { name: "Done" }).click();
  await page.goto(base + "/#recipes");
  await page.getByRole("button", { name: "All recipes" }).click();
  const titles = await page.locator(".label__title").allInnerTexts();
  if (!titles.length || titles.some((t) => /chicken|beef|prawn|salmon|mushroom/i.test(t))) failures.push(`${at}: vegetarian shows ${titles.filter((t) => /chicken|beef|prawn|salmon|mushroom/i.test(t)).join(", ") || "nothing"}`);
  // a new phone: a wrong file changes nothing, the backup brings it all back
  await page.evaluate(() => localStorage.clear());
  await page.goto(base + "/?new#today");
  await page.getByRole("button", { name: "Preferences" }).click();
  const pick = page.locator(".sheet input[type=file]");
  await pick.setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  await page.getByText("Nothing was changed").waitFor({ timeout: 3000 }).catch(() => failures.push(`${at}: a wrong backup file is not refused`));
  await pick.setInputFiles({ name: "b.json", mimeType: "application/json", buffer: backup });
  await page.locator(".undo").waitFor();
  st = await state(page);
  if (st.diary.length !== 3 || st.diets[0] !== "vegetarian") failures.push(`${at}: the backup did not come back whole`);
  await ctx.close();
}

// Plate view hides every calorie; a peek ends by itself; your own recipe joins the list and can be edited, deleted and undone.
for (const text of part === "flows" ? [] : [100, 200]) {
  const ctx = await ctxFor(390, 844, "light", { reducedMotion: text === 200 ? "reduce" : "no-preference" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => failures.push(`plate ${text}%: page error ${e.message}`));
  if (text !== 100) await page.addInitScript((t) => document.addEventListener("DOMContentLoaded", () => (document.documentElement.style.fontSize = `${t}%`)), text);
  await page.goto(base + "/#recipes");
  const layout = async (where) => { for (const f of await layoutProblems(page)) failures.push(`${where} ${text}%: ${f}`); };
  const calories = () => page.evaluate(() => { const c = document.body.cloneNode(true); c.querySelectorAll("script,noscript").forEach((x) => x.remove()); return (c.textContent.match(/\d+\s*kcal/gi) ?? []).length + [...document.querySelectorAll("[aria-label]")].filter((e) => /\d+ kcal/.test(e.ariaLabel)).length; });
  if (!(await calories())) failures.push("calories are not shown by default");
  await page.getByRole("button", { name: /Hide calories/ }).click();
  await page.waitForTimeout(500);
  if (await calories()) failures.push(`plate view still shows ${await calories()} calorie figures in the list`);
  await layout("plate list");
  await page.locator(".label__hit").first().click();
  await page.waitForTimeout(500);
  if (await calories()) failures.push("plate view still shows calories in a recipe");
  await layout("plate recipe");
  if (text === 100) await page.screenshot({ path: `${out}/390-light-10-plate.png` });
  await page.getByRole("button", { name: "Peek at calories" }).click();
  if (!(await calories())) failures.push("peek does not show the calories");
  await page.getByRole("button", { name: "Peek at calories" }).waitFor({ timeout: 6000 }).catch(() => failures.push("a peek does not end"));
  await page.getByRole("button", { name: "Close" }).last().click();

  await page.getByRole("button", { name: "Add yours" }).click();
  await page.getByLabel("Name").fill("Test chicken rice");
  await page.getByLabel(/^Ingredients for/).fill("400g chicken breast\n150g basmati rice\n2 tsp cumin\n20g gochujang");
  await layout("your recipe form");
  if ((await page.locator(".read__odd").count()) !== 1) failures.push("the form does not flag the food it cannot count");
  // closing half way keeps the draft, even over a reload
  await page.getByRole("button", { name: "Close" }).last().click();
  await page.reload();
  await page.getByRole("button", { name: "Finish yours" }).click();
  if ((await page.getByLabel("Name").inputValue()) !== "Test chicken rice") failures.push("a half-written recipe was lost");
  await page.getByLabel(/^Method/).fill("Fry the chicken for 8 minutes.\nServe.");
  await page.getByRole("button", { name: "Add to recipes" }).click();
  if ((await page.locator(".label__title").first().innerText()) !== "Test chicken rice") failures.push("your recipe does not lead the list");
  await page.locator(".label__hit").first().click();
  await layout("your recipe");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Delete" }).click();
  if ((await state(page)).mine.length) failures.push("your recipe was not deleted");
  await page.getByRole("button", { name: "Undo" }).click();
  if ((await state(page)).mine.length !== 1) failures.push("undo did not bring your recipe back");
  await ctx.close();
}

}

await browser.close();
if (failures.length) {
  console.error([...new Set(failures)].join("\n"));
  process.exit(1);
}
console.log(`e2e ok (${engine}${device ? `, ${device} settings` : ""}, ${sizes.map((s) => s.join("x")).join(" and ")}): 18 sure items straight in, 1 doubtful line held, undo and "not food" work, progress shown while reading, photo failures keep photos and edits; no layout problems, inputs >= 16px, >= 3 recipes on target, opens on Today, stays light with the phone in dark mode, recipes grouped and filtered by cuisine, 100% and 200% text, reduced motion; all recipes can be browsed and shopped for; plate view hides calories; your own recipes can be added, edited and deleted; the day, leftovers, week plan, diets and backup work`);
