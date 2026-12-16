/**
 * Measures the app against the targets in WebKit (Safari's engine).
 *   T1  photo of a receipt -> food in the pantry, seconds (desktop CPU as a stand-in for an iPhone 13)
 *   T3  taps from opening the app to a chosen recipe
 *   T5  no sideways overflow, inputs >= 16 px, zero axe-core violations, at 390x844 and 430x932,
 *       light and dark, normal and 200% text
 * Usage: PLAYWRIGHT_BROWSERS_PATH=... node eval/measure-ui.mjs [baseUrl] [outDir] [--engine webkit|chromium] [--t5-only]
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { layoutProblems } from "../tests/e2e/layout.mjs";
import { createRequire } from "node:module";
import { renderText } from "./receipts/render.mjs";

const require = createRequire(import.meta.url);
const pw = await import("/opt/node22/lib/node_modules/playwright/index.mjs");
const argv = process.argv.slice(2);
const engine = argv.includes("--engine") ? argv[argv.indexOf("--engine") + 1] : "webkit";
const [base = "http://localhost:5173", out = "eval/out/ui"] = argv.filter((a) => !a.startsWith("--") && a !== engine);
mkdirSync(out, { recursive: true });
const AXE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const receiptText = readFileSync(new URL("../fixtures/uk-receipt.txt", import.meta.url), "utf8");
const photo = `${out}/fixture-receipt.jpg`;
await renderText(receiptText, "clean", photo);

const browser = await pw[engine].launch();
const iphone = pw.devices["iPhone 13"];
const result = { engine, t1: {}, t3: {}, t5: { checks: 0, failures: [], axe: {} } };

const context = (w, h, scheme) =>
  browser.newContext({ ...iphone, viewport: { width: w, height: h }, screen: { width: w, height: h }, colorScheme: scheme, ...(engine === "chromium" ? { isMobile: true } : {}) });

// ---------------------------------------------------------------- T1 and T3
if (!argv.includes("--t5-only")) {
  // Private Browsing: an ephemeral context, as Safari's private mode is. Does a photo even get stored?
  {
    const ctx = await context(390, 844, "light");
    const page = await ctx.newPage();
    await page.goto(base + "/");
    await page.locator("input[type=file][capture]").setInputFiles(photo);
    await page.waitForTimeout(4000);
    const body = await page.locator("main").innerText();
    result.t1.privateBrowsing = /could not be loaded/.test(body) ? "photo refused: storage would not take it" : "photo accepted";
    await ctx.close();
  }
  // Normal Safari: a persistent profile.
  const { mkdtempSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const ctx = await pw[engine].launchPersistentContext(mkdtempSync(`${tmpdir()}/pm-`), { ...iphone, viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, colorScheme: "light", ...(engine === "chromium" ? { isMobile: true } : {}) });
  const page = await ctx.newPage();
  let taps = 0;
  const tap = async (loc) => {
    taps++;
    await loc.click();
  };
  await page.goto(base + "/");
  // Tap 1 opens the camera; tap 2 is the shutter in the camera, outside the page.
  taps += 2;
  const t0 = Date.now();
  await page.locator("input[type=file][capture]").setInputFiles(photo);
  // The pantry is confirmed when food is in it: either straight away, or after a review step.
  const review = page.getByRole("button", { name: /^Add \d+ and see recipes/ });
  const scans = () => page.evaluate(() => JSON.parse(localStorage.getItem("pantry-macros:v1") ?? "{}").history?.length ?? 0);
  const inPantry = page.waitForFunction(() => JSON.parse(localStorage.getItem("pantry-macros:v1") ?? "{}").inventory?.length > 0, null, { timeout: 180_000 });
  await Promise.race([inPantry, review.waitFor({ timeout: 180_000 })]);
  if (await review.isVisible().catch(() => false)) await tap(review);
  await inPantry;
  result.t1.coldSeconds = (Date.now() - t0) / 1000;
  const st = await page.evaluate(() => JSON.parse(localStorage.getItem("pantry-macros:v1") ?? "{}"));
  result.t1.itemsAdded = (st.inventory ?? []).length;
  result.t1.flagged = (st.inventory ?? []).filter((i) => i.uncertain).length + (st.check ?? []).length;
  await page.screenshot({ path: `${out}/t1-after-photo.png` });
  // Recipes, then choose one.
  if (!(await page.getByRole("heading", { name: "Recipes", level: 1 }).isVisible().catch(() => false))) await tap(page.getByRole("link", { name: /Recipes/ }));
  await page.getByRole("heading", { name: "Recipes", level: 1 }).waitFor();
  await tap(page.locator(".label__hit").first());
  await page.getByRole("dialog").waitFor();
  result.t3.taps = taps;
  await page.screenshot({ path: `${out}/t3-recipe-chosen.png` });

  // A second photo, reader already warm.
  await page.goto(base + "/#scan");
  const before = await scans();
  const t1 = Date.now();
  await page.locator("input[type=file][capture]").setInputFiles(photo);
  await Promise.race([
    page.waitForFunction((n) => (JSON.parse(localStorage.getItem("pantry-macros:v1") ?? "{}").history?.length ?? 0) > n, before, { timeout: 120_000 }),
    review.waitFor({ timeout: 120_000 }),
  ]).catch(() => {});
  result.t1.warmSeconds = (Date.now() - t1) / 1000;
  await ctx.close();
}

// ---------------------------------------------------------------- T5
async function check(page, tag, where) {
  result.t5.checks++;
  const layout = await layoutProblems(page);
  for (const f of layout) result.t5.failures.push(`${tag} ${where}: ${f}`);
  const small = await page.evaluate(() =>
    [...document.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea, select")].filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16).length,
  );
  if (small) result.t5.failures.push(`${tag} ${where}: ${small} inputs under 16px`);
  await page.evaluate(AXE);
  const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] })).violations.map((x) => ({ id: x.id, n: x.nodes.length, impact: x.impact, sample: x.nodes[0]?.target?.join(" ") })));
  for (const x of v) {
    const k = `${x.id} (${x.impact})`;
    result.t5.axe[k] ??= { count: 0, where: [] };
    result.t5.axe[k].count += x.n;
    if (result.t5.axe[k].where.length < 4) result.t5.axe[k].where.push(`${tag} ${where}: ${x.sample}`);
  }
}

for (const [w, h] of [[390, 844], [430, 932]]) {
  for (const scheme of ["light", "dark"]) {
    for (const text of [100, 200]) {
      const tag = `${w}-${scheme}-${text}%`;
      const ctx = await context(w, h, scheme);
      const page = await ctx.newPage();
      page.on("pageerror", (e) => result.t5.failures.push(`${tag}: page error ${e.message}`));
      if (text !== 100) await page.addInitScript((t) => document.addEventListener("DOMContentLoaded", () => (document.documentElement.style.fontSize = `${t}%`)), text);
      await page.goto(base + "/#scan");
      await check(page, tag, "scan");
      const shot = (name) => (text === 100 ? page.screenshot({ path: `${out}/${w}-${scheme}-${name}.png` }) : text === 200 && scheme === "light" ? page.screenshot({ path: `${out}/${w}-text200-${name}.png` }) : null);
      await shot("1-scan");
      // the typed route fills the pantry quickly for the remaining screens
      await page.getByRole("button", { name: /Type or paste|Paste or type|Type a list/ }).click();
      console.error(`pass ${tag}`);
      await page.locator("textarea").fill(receiptText);
      await check(page, tag, "type sheet");
      if ((await page.locator("textarea").inputValue()).length < 100) console.error(`${tag}: the list was cleared while the sheet was checked`);
      await page.getByRole("dialog").getByRole("button", { name: /Read the list|Add to pantry|^Add$/ }).first().click();
      await page.waitForFunction(() => JSON.parse(localStorage.getItem("pantry-macros:v1") ?? "{}").inventory?.length > 0 || document.querySelector(".review"), null, { timeout: 30_000 });
      if (await page.locator(".review").isVisible().catch(() => false)) {
        await check(page, tag, "review");
        await shot("2-review");
        await page.getByRole("button", { name: /^Add \d+ and see recipes/ }).click();
      } else {
        // the new flow: food is in, doubtful lines wait on Scan with an undo offered
        await page.goto(base + "/#scan");
        await page.waitForTimeout(200);
        await check(page, tag, "scan after a list");
        await shot("2-check");
      }
      await page.goto(base + "/#recipes");
      await page.getByRole("heading", { name: "Recipes", level: 1 }).waitFor();
      await check(page, tag, "recipes");
      await shot("3-recipes");
      await page.locator(".label__hit").first().click();
      await page.getByRole("dialog").waitFor();
      await page.waitForTimeout(600); // let the sheet finish sliding in
      await check(page, tag, "recipe sheet");
      await shot("4-recipe");
      for (const t of ["pantry", "saved", "shop"]) {
        await page.goto(base + `/#${t}`);
        await page.waitForTimeout(500); // past the tab colour transition
        await check(page, tag, t);
        await shot(`5-${t}`);
      }
      await ctx.close();
    }
  }
}
await browser.close();
writeFileSync(`${out}/measure.json`, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ ...result, t5: { checks: result.t5.checks, failures: result.t5.failures.length, axe: Object.fromEntries(Object.entries(result.t5.axe).map(([k, v]) => [k, v.count])) } }, null, 2));
if (result.t5.failures.length) console.log(result.t5.failures.slice(0, 20).join("\n"));
