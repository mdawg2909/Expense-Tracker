// End-to-end check: fixture receipt -> inventory -> recipes, at both iPhone sizes, light and dark.
// Usage: node tests/e2e/flow.mjs [baseUrl] [outDir]
import { readFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = await import(process.env.PLAYWRIGHT_PATH ?? "playwright")); }

const base = process.argv[2] ?? "http://localhost:5173";
const out = process.argv[3] ?? "screens";
mkdirSync(out, { recursive: true });
const receipt = readFileSync(new URL("../../fixtures/uk-receipt.txt", import.meta.url), "utf8");
const browser = await chromium.launch();
const failures = [];

for (const [w, h] of [[390, 844], [430, 932]]) {
  for (const scheme of ["light", "dark"]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: scheme, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => failures.push(`${w} ${scheme}: page error ${e.message}`));
    await page.goto(base + "/");
    const tag = `${w}-${scheme}`;
    const overflow = async (where) => {
      const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (o > 0) failures.push(`${tag} ${where}: horizontal overflow ${o}px`);
      const small = await page.evaluate(() => [...document.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea, select")].filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16).length);
      if (small) failures.push(`${tag} ${where}: ${small} inputs under 16px (iOS zooms)`);
    };
    await page.screenshot({ path: `${out}/${tag}-1-scan-empty.png` });
    await overflow("scan empty");

    // Tap 1: type a list. Paste the receipt, read it.
    await page.getByRole("button", { name: "Type or paste" }).click();
    await page.locator("textarea").fill(receipt);
    await overflow("type sheet");
    await page.getByRole("button", { name: "Read the list" }).click();
    await page.getByRole("heading", { name: /Found/ }).waitFor();
    await page.screenshot({ path: `${out}/${tag}-2-review.png`, fullPage: true });
    await overflow("review");
    // Tap 2: add and see recipes.
    await page.getByRole("button", { name: /^Add \d+ and see recipes/ }).click();
    await page.getByRole("heading", { name: "Recipes" }).waitFor();
    await page.screenshot({ path: `${out}/${tag}-3-recipes.png` });
    await page.screenshot({ path: `${out}/${tag}-3-recipes-full.png`, fullPage: true });
    await overflow("recipes");
    const onTarget = Number(await page.locator(".list-head").first().locator(".list-head__count").textContent());
    if (onTarget < 3) failures.push(`${tag}: only ${onTarget} recipes on target`);

    // Tap 3: open a recipe, step servings.
    await page.locator(".label__hit").first().click();
    await page.getByRole("dialog").waitFor();
    await page.getByRole("button", { name: "More: Servings" }).click();
    await page.screenshot({ path: `${out}/${tag}-4-recipe.png` });
    await overflow("recipe sheet");
    await page.getByRole("button", { name: "Start cooking" }).click();
    await page.screenshot({ path: `${out}/${tag}-5-cook.png` });
    await overflow("cook");
    await page.getByRole("button", { name: "Leave cook mode" }).click();
    await page.getByRole("button", { name: "Close" }).last().click();

    // Targets sheet with a custom value that does not add up.
    await page.locator(".readout--button").click();
    await page.locator(".field", { hasText: "Protein" }).locator("input").fill("260");
    await page.locator(".alert").waitFor();
    await page.screenshot({ path: `${out}/${tag}-6-targets.png` });
    await overflow("targets");
    await page.getByRole("button", { name: "Done" }).click();

    await page.goto(base + "/#pantry");
    await page.screenshot({ path: `${out}/${tag}-7-pantry.png`, fullPage: true });
    await overflow("pantry");
    await page.goto(base + "/#shop");
    await overflow("shop");
    await ctx.close();
  }
}
// Failure path: a blurry photo and an unreachable reader keep photos and edits, and say how to fix it.
{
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

  // Free path: a receipt photo is read on the phone, no AI anywhere
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await page.route("**/api/pantry", (route) => (route.request().postDataJSON().image ? route.abort() : route.continue()));
    await page.goto(base + "/#scan");
    await page.locator("input[type=file][multiple]").setInputFiles({ name: "receipt.jpg", mimeType: "image/jpeg", buffer: sharp });
    await page.getByRole("button", { name: /Add \d+ and see recipes/ }).waitFor({ timeout: 120_000 });
    const found = await page.locator(".review").innerText().catch(() => page.locator("body").innerText());
    for (const food of ["Chicken breast", "Basmati rice", "Broccoli", "Bananas"]) if (!found.includes(food)) failures.push(`receipt photo read on the phone is missing ${food}`);
    if ((await page.locator(".job").count()) !== 0) failures.push("a read photo was kept");
    await ctx.close();
  }
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  // a server with an AI that is failing: photos the phone cannot read as text go to it
  await page.route("**/api/pantry", (route) => {
    const body = route.request().postDataJSON();
    if (body.action === "status") return route.fulfill({ status: 200, contentType: "application/json", body: '{"ai":true}' });
    if (body.image) return route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: { code: "llm_unavailable", message: "The photo reader is busy.", fix: "Your photo is kept. Wait a minute, then retry." } }) });
    return route.continue();
  });
  await page.goto(base + "/#pantry");
  await page.getByRole("button", { name: "Add item" }).click();
  await page.locator(".sheet input.input").first().fill("chicken thighs");
  await page.locator(".sheet input[type=number]").fill("600");
  await page.getByRole("button", { name: "Save" }).click();
  await page.goto(base + "/#scan");
  await page.locator("input[type=file][multiple]").setInputFiles([
    { name: "fridge.jpg", mimeType: "image/jpeg", buffer: fridge },
    { name: "blurry.jpg", mimeType: "image/jpeg", buffer: blurry },
  ]);
  await page.locator(".job--failed").waitFor();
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
  if (!(await page.getByText("Chicken thighs").count())) failures.push("pantry edit was lost");
  await ctx.close();
}

await browser.close();
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("e2e ok: receipt photo read on the phone without AI; photo failures keep photos and edits; no overflow, inputs >= 16px, >= 3 recipes on target at 390x844 and 430x932, light and dark");
