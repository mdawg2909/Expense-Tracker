/**
 * Turns receipt text into the kind of photo a phone takes: paper on a table,
 * then one of five conditions (clean, tilted, faded, crumpled, blurry), sized
 * the way the app sizes photos (2000 px on the long edge, JPEG 0.82).
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";

export const VARIANTS = ["clean", "tilted", "faded", "crumpled", "blurry"];

function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}
export const variantOf = (id) => VARIANTS[Math.floor(hash(id) / 3) % VARIANTS.length];

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function page(text, variant, seed) {
  const lines = text.split("\n").length;
  const cols = Math.max(...text.split("\n").map((l) => l.length));
  // fit the paper in a 1500 x 2000 frame with a margin, like a photo of the whole receipt
  const natW = cols * 9.6 + 48;
  const natH = lines * 19 + 64;
  const scale = Math.min((1500 * 0.84) / natW, (2000 * 0.9) / natH);
  const ink = variant === "faded" ? "#8a8a8a" : "#1d1d1f";
  const tf = {
    clean: "rotate(0.4deg)",
    tilted: `perspective(1800px) rotateX(${8 + (seed % 6)}deg) rotate(${(seed % 2 ? 1 : -1) * (3 + (seed % 4))}deg)`,
    faded: "rotate(-0.8deg)",
    crumpled: "rotate(1.2deg)",
    blurry: "rotate(-0.5deg)",
  }[variant];
  const filter = { clean: "", tilted: "", faded: "contrast(0.8) brightness(1.05)", crumpled: "url(#crumple)", blurry: "blur(1.6px)" }[variant];
  return `<!doctype html><html><head><style>
  html,body{margin:0;width:1500px;height:2000px;overflow:hidden;background:radial-gradient(circle at 30% 20%,#9a8c7a,#5e5246)}
  .wrap{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(${scale.toFixed(3)}) ${tf};transform-origin:center}
  .paper{background:linear-gradient(170deg,#fbfaf6,#efece4 70%,#e4e0d6);padding:32px 24px;box-shadow:0 6px 18px rgba(0,0,0,.35);filter:${filter}}
  pre{margin:0;font:16px/19px "DejaVu Sans Mono",monospace;color:${ink};letter-spacing:0}
  .light{position:absolute;inset:0;background:linear-gradient(120deg,rgba(255,255,255,.18),rgba(0,0,0,.18));mix-blend-mode:multiply;pointer-events:none}
  </style></head><body>
  <svg width="0" height="0" style="position:absolute"><filter id="crumple"><feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="2" seed="${seed % 97}"/><feDisplacementMap in="SourceGraphic" scale="9"/></filter></svg>
  <div class="wrap"><div class="paper"><pre>${esc(text)}</pre></div></div><div class="light"></div>
  <canvas id="n" width="1500" height="2000" style="position:absolute;inset:0;opacity:.07"></canvas>
  <script>
  let a=${seed};const r=()=>{a=(a*1664525+1013904223)>>>0;return a/4294967296};
  const g=document.getElementById('n').getContext('2d');const d=g.createImageData(1500,2000);
  for(let i=0;i<d.data.length;i+=4){const v=r()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}
  g.putImageData(d,0,0);
  </script></body></html>`;
}

/** Renders each receipt once, in its fixed condition. Returns the photo paths. */
export async function renderAll(receipts, outDir) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 2000 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const shots = [];
  for (const r of receipts) {
    const variant = variantOf(r.id);
    await p.setContent(page(r.text, variant, hash(r.id)));
    const file = join(outDir, `${r.id}.jpg`);
    await p.screenshot({ path: file, type: "jpeg", quality: 82 });
    writeFileSync(join(outDir, `${r.id}.json`), JSON.stringify({ chain: r.chain, variant, truth: r.truth }, null, 2));
    shots.push({ id: r.id, file, variant });
  }
  await browser.close();
  return shots;
}

/** One photo of any receipt text, in a named condition. */
export async function renderText(text, variant, file, seed = 7) {
  const browser = await chromium.launch();
  const p = await browser.newPage({ viewport: { width: 1500, height: 2000 }, deviceScaleFactor: 1 });
  await p.setContent(page(text, variant, seed));
  await p.screenshot({ path: file, type: "jpeg", quality: 82 });
  await browser.close();
}
