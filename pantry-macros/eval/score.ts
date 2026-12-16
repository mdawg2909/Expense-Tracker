import type { InventoryItem, Unit } from "../shared/types";

/** What a receipt line really is: the food and how much of it. */
export interface TruthItem {
  foodId: string;
  grams: number | null;
  quantity: number | null;
  unit: Unit | null;
}

export interface Score {
  tp: number; // truth foods found as that food
  fp: number; // found items with no truth line behind them
  fn: number; // truth foods not found
  amountRight: number; // found as that food and the amount is right
  lines: number; // truth food lines
  precision: number;
  recall: number;
  lineAccuracy: number; // amountRight / lines
  mistakes: string[];
}

const close = (a: number, b: number) => Math.abs(a - b) <= 0.05 * Math.max(a, b);

/** Right amount: within 5% by weight, or the same count for counted things. */
export function amountMatches(found: InventoryItem, t: TruthItem): boolean {
  if (t.unit === "each") return found.unit === "each" && found.quantity === t.quantity;
  if (t.grams != null && found.grams != null) return close(found.grams, t.grams);
  return false;
}

const show = (x: { grams: number | null; quantity: number | null; unit: Unit | null }) =>
  x.unit === "each" ? `${x.quantity ?? "?"} each` : `${x.grams ?? "?"} g`;

export function scoreItems(found: InventoryItem[], truth: TruthItem[]): Score {
  const used = new Set<number>();
  let tp = 0;
  let amountRight = 0;
  const mistakes: string[] = [];
  for (const t of truth) {
    const candidates = found.map((f, i) => ({ f, i })).filter(({ f, i }) => !used.has(i) && f.foodId === t.foodId);
    const pick = candidates.find(({ f }) => amountMatches(f, t)) ?? candidates[0];
    if (!pick) {
      mistakes.push(`missed ${t.foodId} (${show(t)})`);
      continue;
    }
    used.add(pick.i);
    tp++;
    if (amountMatches(pick.f, t)) amountRight++;
    else mistakes.push(`${t.foodId}: read ${show(pick.f)}, really ${show(t)} — "${pick.f.raw ?? pick.f.name}"`);
  }
  const extra = found.filter((_, i) => !used.has(i));
  for (const f of extra) mistakes.push(`extra ${f.foodId ?? "unmatched"} from "${f.raw ?? f.name}"`);
  const fp = extra.length;
  const fn = truth.length - tp;
  return {
    tp,
    fp,
    fn,
    amountRight,
    lines: truth.length,
    precision: tp + fp ? tp / (tp + fp) : 1,
    recall: truth.length ? tp / truth.length : 1,
    lineAccuracy: truth.length ? amountRight / truth.length : 1,
    mistakes,
  };
}

/** Add scores across receipts. */
export function sumScores(scores: Score[]): Score {
  const s = scores.reduce(
    (a, b) => ({ ...a, tp: a.tp + b.tp, fp: a.fp + b.fp, fn: a.fn + b.fn, amountRight: a.amountRight + b.amountRight, lines: a.lines + b.lines, mistakes: [...a.mistakes, ...b.mistakes] }),
    { tp: 0, fp: 0, fn: 0, amountRight: 0, lines: 0, precision: 0, recall: 0, lineAccuracy: 0, mistakes: [] as string[] },
  );
  return { ...s, precision: s.tp + s.fp ? s.tp / (s.tp + s.fp) : 1, recall: s.lines ? s.tp / s.lines : 1, lineAccuracy: s.lines ? s.amountRight / s.lines : 1 };
}

/** The regression gate: more than 2 points under the recorded floor fails. */
export const GATE_SLACK = 0.02;
export function belowFloor(score: number, floor: number | undefined): boolean {
  return floor !== undefined && score < floor - GATE_SLACK;
}
