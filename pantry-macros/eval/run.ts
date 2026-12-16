/**
 * npm run eval                 text layer, train split
 * npm run eval -- --photo      also the photo layer (renders and reads photos; slow)
 * npm run eval -- --heldout    score the held-out third instead (do this once, at the end)
 * npm run eval -- --record     write the train text score to eval/baseline.json
 * npm run eval -- --real       score photos in data/receipts/real
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { parseLines } from "../shared/receipt";
import { generateReceipts, type LabelledReceipt } from "./receipts/generate";
import { scoreItems, sumScores, type Score, type TruthItem } from "./score";

const args = new Set(process.argv.slice(2));
const split: LabelledReceipt["split"] = args.has("--heldout") ? "heldout" : "train";
const OUT = "eval/out";
mkdirSync(OUT, { recursive: true });

const receipts = generateReceipts(1, 70).filter((r) => r.split === split);
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const line = (label: string, s: Score) =>
  `${label.padEnd(22)} ${String(s.lines).padStart(5)} ${pct(s.lineAccuracy).padStart(7)} ${pct(s.recall).padStart(7)} ${pct(s.precision).padStart(7)}`;

function table(title: string, scored: { r: { chain: string; long?: boolean }; s: Score }[]) {
  console.log(`\n${title}`);
  console.log(`${"".padEnd(22)} ${"lines".padStart(5)} ${"right".padStart(7)} ${"found".padStart(7)} ${"precise".padStart(7)}`);
  const chains = [...new Set(scored.map((x) => x.r.chain))];
  for (const c of chains) console.log(line(c, sumScores(scored.filter((x) => x.r.chain === c).map((x) => x.s))));
  const all = sumScores(scored.map((x) => x.s));
  console.log(line("ALL", all));
  return all;
}

const report: Record<string, unknown> = { split, receipts: receipts.length };

const text = table(`Text layer (${split}, ${receipts.length} receipts): parser on clean text`, receipts.map((r) => ({ r, s: scoreItems(parseLines(r.text).items, r.truth) })));
report.text = { lineAccuracy: text.lineAccuracy, precision: text.precision, recall: text.recall, lines: text.lines, mistakes: text.mistakes };

async function photoLayer() {
  const { renderAll } = await import("./receipts/render.mjs");
  const { readPhotos } = await import("./ocr-node");
  const shots: { id: string; file: string; variant: string }[] = await renderAll(receipts, OUT);
  const read = await readPhotos(shots.map((s) => s.file));
  const byId = new Map(receipts.map((r) => [r.id, r]));
  const scored = shots.map((s, i) => {
    const r = byId.get(s.id)!;
    return { r: { chain: `${r.chain}/${s.variant}` }, s: scoreItems(parseLines(read[i].text, "receipt").items, r.truth), ms: read[i].ms, variant: s.variant };
  });
  const all = table(`Photo layer (${split}): render → Tesseract → parser`, scored);
  for (const v of [...new Set(scored.map((x) => x.variant))]) console.log(line(`  ${v}`, sumScores(scored.filter((x) => x.variant === v).map((x) => x.s))));
  const ms = read.map((x) => x.ms).sort((a, b) => a - b);
  console.log(`OCR time per photo: median ${ms[Math.floor(ms.length / 2)]} ms, slowest ${ms[ms.length - 1]} ms`);
  report.photo = { lineAccuracy: all.lineAccuracy, precision: all.precision, recall: all.recall, lines: all.lines, medianMs: ms[Math.floor(ms.length / 2)], mistakes: all.mistakes };
}

async function realLayer() {
  const dir = "data/receipts/real";
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => /\.(jpe?g|png)$/i.test(f)) : [];
  if (!files.length) return console.log("\nReal photos: none yet (see data/receipts/real/README.md)");
  const { readPhotos } = await import("./ocr-node");
  const read = await readPhotos(files.map((f) => join(dir, f)));
  const scored = files.map((f, i) => {
    const truth = JSON.parse(readFileSync(join(dir, f.replace(/\.\w+$/, ".json")), "utf8")) as TruthItem[];
    return { r: { chain: f }, s: scoreItems(parseLines(read[i].text).items, truth) };
  });
  const all = table("Real photos", scored);
  report.real = { lineAccuracy: all.lineAccuracy, lines: all.lines, mistakes: all.mistakes };
}

if (args.has("--photo")) await photoLayer();
if (args.has("--real")) await realLayer();
if (args.has("--record")) {
  if (split !== "train") throw new Error("Only the train split is recorded as the baseline.");
  writeFileSync("eval/baseline.json", JSON.stringify({ text: { train: Number(text.lineAccuracy.toFixed(4)) } }, null, 2) + "\n");
  console.log("\nRecorded eval/baseline.json");
}
writeFileSync(join(OUT, `report-${split}.json`), JSON.stringify(report, null, 2));
if (args.has("--mistakes")) for (const m of (report.text as { mistakes: string[] }).mistakes) console.log(" -", m);
