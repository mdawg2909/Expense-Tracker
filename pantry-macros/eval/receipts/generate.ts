import { CHAINS, type Chain, type Rng } from "./chains";
import { FOOD_PRODUCTS, OTHER_PRODUCTS, type Pack, type Product } from "./products";
import type { TruthItem } from "../score";

export { CHAINS };

export interface LabelledReceipt {
  id: string;
  chain: string;
  split: "train" | "heldout";
  long: boolean;
  text: string;
  truth: TruthItem[];
}

/** Small seeded generator (mulberry32), so the same seed gives the same receipts. */
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a. The split depends only on the id, so it never moves. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}
export const splitOf = (id: string): LabelledReceipt["split"] => (hash(id) % 3 === 0 ? "heldout" : "train");

const pick = <T,>(r: Rng, xs: T[]) => xs[Math.floor(r() * xs.length)];
const price = (r: Rng, [lo, hi]: [number, number]) => Math.round((lo + r() * (hi - lo)) * 20) / 20 - 0.01 * Math.floor(r() * 2);

function truthFor(foodId: string, pack: Pack, count: number, kg = 0): TruthItem {
  switch (pack.kind) {
    case "weight":
      return { foodId, grams: pack.grams * count, quantity: pack.grams * count, unit: "g" };
    case "volume":
      return { foodId, grams: pack.ml * count, quantity: pack.ml * count, unit: "ml" };
    case "count":
      return { foodId, grams: null, quantity: pack.n * count, unit: "each" };
    case "single":
      return { foodId, grams: null, quantity: count, unit: "each" };
    case "loose":
      return { foodId, grams: Math.round(kg * 1000), quantity: Math.round(kg * 1000), unit: "g" };
  }
}

function receipt(chain: Chain, id: string, r: Rng, long: boolean): LabelledReceipt {
  const nFood = long ? 22 + Math.floor(r() * 14) : 5 + Math.floor(r() * 9);
  const nOther = Math.floor(r() * (long ? 4 : 3));
  const chosen: Product[] = [];
  const pool = [...FOOD_PRODUCTS];
  for (let i = 0; i < nFood && pool.length; i++) chosen.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  const others = [...OTHER_PRODUCTS];
  for (let i = 0; i < nOther; i++) chosen.splice(Math.floor(r() * (chosen.length + 1)), 0, others.splice(Math.floor(r() * others.length), 1)[0]);

  const lines = [...chain.header(r)];
  const truth: TruthItem[] = [];
  let total = 0;
  for (const p of chosen) {
    const pack = pick(r, p.packs);
    const name = chain.style(pick(r, p.names), r);
    if (pack.kind === "loose") {
      const kg = Math.round((pack.min + r() * (pack.max - pack.min)) * 1000) / 1000;
      lines.push(...chain.weighed(name, kg, pack.perKg));
      total += kg * pack.perKg;
      if (p.foodId) truth.push(truthFor(p.foodId, pack, 1, kg));
      continue;
    }
    const count = r() < 0.12 ? 2 + Math.floor(r() * 2) : 1;
    const each = Math.max(0.1, price(r, p.price));
    const size = pack.kind === "single" ? "" : pack.label;
    lines.push(...chain.item({ name, size, price: each, count }));
    total += each * count;
    if (p.foodId) truth.push(truthFor(p.foodId, pack, count));
    const saving = chain.saving(r);
    if (saving && r() < 0.35) lines.push(saving);
  }
  lines.push(...chain.footer(Math.round(total * 100) / 100, r));
  return { id, chain: chain.id, split: splitOf(id), long, text: lines.join("\n"), truth };
}

/** n labelled receipts, spread across the seven chains, about one in five long. */
export function generateReceipts(seed: number, n: number): LabelledReceipt[] {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) => {
    const chain = CHAINS[i % CHAINS.length];
    const long = r() < 0.2;
    return receipt(chain, `${chain.id}-${seed}-${i}`, r, long);
  });
}
