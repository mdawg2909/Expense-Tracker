/**
 * Measures the app against the targets in WebKit (Safari's engine).
 *   T1  photo of a receipt -> food in the pantry, seconds (desktop CPU as a stand-in for an iPhone 13)
 *   T3  taps from opening the app to a chosen recipe
 *   T5  no sideways overflow, inputs >= 16 px, zero axe-core violations, at 390x844 and 430x932,
 *       light and dark, normal and 200% text
 * Usage: PLAYWRIGHT_BROWSERS_PATH=... node eval/measure-ui.mjs [baseUrl] [outDir] [--engine webkit|chromium]
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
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
{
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
  const added = page.locator("[data-added-count]");
  const review = page.getByRole("button", { name: /^Add \d+ and see recipes/ });
  await Promise.race([added.waitFor({ timeout: 180_000 }), review.waitFor({ timeout: 180_000 })]);
  if (await review.isVisible().catch(() => false)) await tap(review);
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("pantry-macros:v1") ?? "{}").inventory?.length > 0, null, { timeout: 30_000 });
  result.t1.coldSeconds = (Date.now() - t0) / 1000;
  const inv = await page.evaluate(() => JSON.parse(localStorage.getItem("pantry-macros:v1") ?? "{}").inventory ?? []);
  result.t1.itemsAdded = inv.length;
  result.t1.flagged = inv.filter((i) => i.uncertain).length;
  // Recipes, then choose one.
  if (!(await page.getByRole("heading", { name: "Recipes", level: 1 }).isVisible().catch(() => false))) await tap(page.getByRole("link", { name: /Recipes/ }));
  await page.getByRole("heading", { name: "Recipes", level: 1 }).waitFor();
  await tap(page.locator(".label__hit").first());
  await page.getByRole("dialog").waitFor();
  result.t3.taps = taps;
  await page.screenshot({ path: `${out}/t3-recipe-chosen.png` });

  // A second photo, reader already warm.
  await page.goto(base + "/#scan");
  const t1 = Date.now();
  await page.locator("input[type=file][capture]").setInputFiles(photo);
  await Promise.race([added.waitFor({ timeout: 120_000 }), review.waitFor({ timeout: 120_000 })]).catch(() => {});
  result.t1.warmSeconds = (Date.now() - t1) / 1000;
  await ctx.close();
}

// ---------------------------------------------------------------- T5
async function check(page, tag, where) {
  result.t5.checks++;
  // overflow-x: clip on html and body keeps scrollWidth honest-looking, so measure the boxes themselves
  const layout = await page.evaluate(() => {
    const W = document.documentElement.clientWidth;
    const shown = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && !el.closest(".visually-hidden, [inert], [hidden]"); };
    const scroller = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === "auto" || o === "scroll") return true; } return false; };
    const layer = (el) => { for (let p = el; p; p = p.parentElement) { const pos = getComputedStyle(p).position; if (pos === "fixed" || pos === "sticky") return p; } return null; };
    const name = (el) => el.tagName.toLowerCase() + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : "");
    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      if (!shown(el) || scroller(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.right > W + 1 || r.left < -1) out.push(`off screen: ${name(el)} (${Math.round(r.left)} to ${Math.round(r.right)} of ${W})`);
    }
    // text drawn over other text, compared within the same layer
    const texts = [...document.querySelectorAll("body *")].filter((el) => shown(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
    const boxes = texts.map((el) => { const rg = document.createRange(); rg.selectNodeContents(el); return { el, r: rg.getBoundingClientRect(), layer: layer(el) }; });
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.layer !== b.layer || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (x > 2 && y > 0.4 * Math.min(a.r.height, b.r.height)) out.push(`text over text: ${name(a.el)} "${a.el.textContent.trim().slice(0, 20)}" and ${name(b.el)} "${b.el.textContent.trim().slice(0, 20)}"`);
    }
    return [...new Set(out)].slice(0, 8);
  });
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
      await page.getByRole("button", { name: /Type or paste|Paste or type/ }).click();
      await page.locator("textarea").fill(receiptText);
      await check(page, tag, "type sheet");
      await page.getByRole("button", { name: /Read the list|Add/ }).last().click();
      await page.waitForFunction(() => JSON.parse(localStorage.getItem("pantry-macros:v1") ?? "{}").inventory?.length > 0 || document.querySelector(".review"), null, { timeout: 30_000 });
      if (await page.locator(".review").isVisible().catch(() => false)) {
        await check(page, tag, "review");
        await shot("2-review");
        await page.getByRole("button", { name: /^Add \d+ and see recipes/ }).click();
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
        await page.waitForTimeout(150);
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
