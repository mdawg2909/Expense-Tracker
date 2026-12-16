import { FOOD_BY_ID, FOODS, matchFood } from "./foods";
import type { InventoryItem, Unit } from "./types";

/** Shelf-edge and till abbreviations seen on UK supermarket receipts. */
const ABBREV: Record<string, string> = {
  chkn: "chicken", chk: "chicken", chick: "chicken", brst: "breast", bst: "breast", flts: "fillets", fllts: "fillets", fil: "fillets", thgh: "thigh", thghs: "thighs",
  bf: "beef", mnce: "mince", mince: "mince", trky: "turkey", slmn: "salmon", smn: "salmon",
  brit: "british", semi: "semi", skmd: "skimmed", skm: "skimmed", mlk: "milk", wht: "white", whl: "whole", wml: "wholemeal", wmeal: "wholemeal", brd: "bread",
  yog: "yoghurt", yogh: "yoghurt", ygt: "yoghurt", grk: "greek", gk: "greek", ched: "cheddar", chdr: "cheddar", mat: "mature", chs: "cheese",
  toms: "tomatoes", tom: "tomatoes", chpd: "chopped", bns: "beans", kid: "kidney", kdny: "kidney", chkpeas: "chickpeas",
  swt: "sweet", pot: "potatoes", pots: "potatoes", potats: "potatoes", froz: "frozen", frzn: "frozen", brocc: "broccoli", broc: "broccoli", spnch: "spinach", onin: "onions", onions: "onions", rd: "red", grn: "green", pprs: "peppers", ppr: "pepper", mush: "mushrooms", mshrm: "mushrooms", crrts: "carrots", crt: "carrots",
  bas: "basmati", bsmti: "basmati", rce: "rice", oat: "oats", rld: "rolled", prdg: "porridge", pst: "pasta", wholewht: "wholewheat",
  tna: "tuna", chnks: "chunks", chnk: "chunks", sprg: "spring", wtr: "water", brine: "brine",
  bnna: "bananas", bnns: "bananas", bananas: "bananas", appl: "apples", blbry: "blueberries", avo: "avocado", avoc: "avocados",
  lge: "large", lrg: "large", med: "medium", fr: "free", rng: "range", frrng: "free range", org: "organic", ess: "essentials", vlu: "value",
  pb: "peanut butter", olv: "olive", oliv: "olive", evoo: "extra virgin olive oil", btr: "butter",
};

// Words in a line that say it is not something you eat.
const NON_FOOD = [
  "carrier bag", "bag for life", "bag", "washing up", "washing-up", "detergent", "bleach", "shower gel", "shwr gel", "shampoo", "conditioner", "toothpaste",
  "deodorant", "deo", "toilet roll", "toilet tissue", "loo roll", "kitchen roll", "bin bags", "foil", "cling film", "batteries", "nappies", "tissues",
  "cleaner", "sponge", "bin liners", "liners", "capsules", "non bio", "light bulb", "fabric", "laundry", "dishwasher", "razor", "hand wash", "handwash", "lynx", "magazine", "card", "stamps", "lottery",
];
// Till lines that are not products at all.
const TILL = /\b(sub ?total|total|balance|change|cash|visa|mastercard|debit|credit|contactless|card ending|auth|merchant|vat|saving|savings|promotion|multibuy|discount|points|loyalty|reward|receipt|thank|items?\b.*sold|tel\b|store\b|served by|till\b|\bop\s+\d|refund|amount due|reg\b|pan\b|aid\b)/i;
const DATE_TIME = /\b\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\b|\b\d{1,2}:\d{2}\b/;
const PRICE = /-?£?\s?\d+\.\d{2}\s*[a-z]?$/i;

const uid = () => Math.random().toString(36).slice(2, 10);

interface Qty { quantity: number | null; unit: Unit | null; grams: number | null }

function parseQuantity(text: string): { rest: string; qty: Qty; count: number } {
  let rest = text;
  let count = 1;
  let qty: Qty = { quantity: null, unit: null, grams: null };

  // "4X145G" multipack
  const multi = rest.match(/\b(\d+)\s*x\s*(\d+(?:\.\d+)?)\s*(kg|g|ml|cl|l)\b/i);
  if (multi) {
    const n = Number(multi[1]);
    const each = toMetric(Number(multi[2]), multi[3]);
    qty = { quantity: n * each.value, unit: each.unit, grams: n * each.value };
    rest = rest.replace(multi[0], " ");
  } else {
    const size = rest.match(/\b(\d+(?:\.\d+)?)\s*(kg|g|ml|cl|l|ltr|litre|pt|pints?)\b/i);
    if (size) {
      const m = toMetric(Number(size[1]), size[2]);
      qty = { quantity: m.value, unit: m.unit, grams: m.value };
      rest = rest.replace(size[0], " ");
    }
  }
  // leading "2 x" or "2" on a typed line
  const lead = rest.match(/^\s*(\d+)\s*(x|×)?\s+(?=[a-z])/i);
  if (lead) {
    count = Number(lead[1]);
    rest = rest.slice(lead[0].length);
  }
  // pack counts: "3PK", "PK3", "12 PACK", trailing "12" for eggs
  const pack = rest.match(/\b(\d+)\s*(pk|pack|pck)\b|\b(pk|pack)\s*(\d+)\b/i);
  if (pack) {
    const n = Number(pack[1] ?? pack[4]);
    if (qty.quantity == null) qty = { quantity: n, unit: "each", grams: null };
    rest = rest.replace(pack[0], " ");
  } else {
    const trailing = rest.match(/\s(\d{1,2})\s*$/);
    if (trailing && qty.quantity == null) {
      qty = { quantity: Number(trailing[1]), unit: "each", grams: null };
      rest = rest.replace(trailing[0], " ");
    }
  }
  return { rest, qty, count };
}

function toMetric(v: number, u: string): { value: number; unit: Unit } {
  const unit = u.toLowerCase();
  if (unit === "kg") return { value: v * 1000, unit: "g" };
  if (unit === "g") return { value: v, unit: "g" };
  if (unit === "l" || unit === "ltr" || unit === "litre") return { value: Math.round(v * 1000), unit: "ml" };
  if (unit === "cl") return { value: v * 10, unit: "ml" };
  if (unit === "pt" || unit.startsWith("pint")) return { value: Math.round(v * 568), unit: "ml" }; // UK pint: 568 ml
  return { value: v, unit: "ml" };
}

// Every word the app already knows, so a misread is only corrected toward one of them
let VOCAB: Set<string> | null = null;
const vocab = () =>
  (VOCAB ??= new Set([...Object.keys(ABBREV), ...Object.values(ABBREV), ...FOODS.flatMap((f) => [...f.aliases, f.name.toLowerCase()])].flatMap((w) => w.split(/\s+/))));

/** A photo reader's one-letter slip ("CHIN" for CHKN): the known abbreviation one letter away. */
function ocrNeighbour(w: string): string | null {
  if (w.length < 4 || vocab().has(w)) return null;
  const near = Object.keys(ABBREV).filter((k) => k.length === w.length && [...k].filter((c, i) => c !== w[i]).length === 1);
  return near.length === 1 ? near[0] : null;
}

function expand(text: string, ocr = false): { text: string; unknown: string[] } {
  const unknown: string[] = [];
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9% ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      if (ABBREV[w]) return ABBREV[w];
      const near = ocr ? ocrNeighbour(w) : null;
      if (near) {
        unknown.push(w); // corrected, so the person checks it
        return ABBREV[near];
      }
      // a short consonant cluster is an abbreviation we could not expand
      if (/^[a-z]{2,6}$/.test(w) && !/[aeiouy]/.test(w)) unknown.push(w);
      return w;
    });
  return { text: words.join(" "), unknown };
}

/**
 * Words that describe a product without changing what food it is: shop and
 * range names, sizes, cuts, how it is packed or prepared, and the filler of a
 * typed list. Any other word left over after a food matched means the line
 * may be something else ("PASTA SAUCE", "OAT MILK"), so it waits for a tap.
 */
const NEUTRAL = new Set(
  (
    "tesco sainsbury sainsburys js asda aldi lidl morrisons waitrose co op coop iceland ocado m s ms finest taste the difference extra special essentials value smart price everyday deluxe specially selected simply by " +
    "organic british brit scottish scot welsh irish english uk farm farmhouse " +
    "fresh large medium small mini big jumbo free range lean mature mild natural plain classic original premium standard loose whole half mixed weight family " +
    "pack multipack bag tin tinned can canned jar bottle block box punnet bunch net tray carton pot tub loaf dozen each pcs piece pieces x " +
    "chopped sliced diced grated frozen chilled raw cooked boneless skinless skin on off fillet fillets loin loins steak steaks chunks florets spears baby washed prepared trimmed ready to eat " +
    "fat reduced low high light lite semi skimmed in with of and a an for some few couple about approx roughly my"
  ).split(" "),
);
const stem = (w: string) => w.replace(/(es|s)$/, "");

/** Variety and cut words that stay the same food: gala apples, salted butter, split lentils. */
export const VARIETY: Record<string, string> = {
  "turkey-mince": "breast", lentils: "split", honey: "clear set squeezy runny", "peanut-butter": "smooth crunchy", butter: "salted unsalted spreadable",
  spinach: "leaf", apples: "gala braeburn pink lady jazz granny smith royal cox", avocado: "ripe ripen", "olive-oil": "virgin pure", mushrooms: "closed cup chestnut button white",
  lemon: "unwaxed waxed", "basmati-rice": "easy cook", "soy-sauce": "dark light", feta: "greek pdo cheese", potatoes: "white maris piper king edward baking", quinoa: "white",
  tomatoes: "salad cherry vine", "chopped-tomatoes": "italian", garlic: "bulb bulbs", chickpeas: "water", "kidney-beans": "water", couscous: "cous",
};

/**
 * Words of a matched line that neither its food nor a describing word
 * accounts for. A word counts as accounted for in its printed or its expanded
 * form ("CHICK PEAS" is not chicken), and a cut-off last word ("FUSILL") when
 * it starts a word that is.
 */
function leftover(rest: string, food: { id: string; name: string; aliases: string[] }): string[] {
  const own = new Set([...food.aliases, food.name.toLowerCase(), VARIETY[food.id] ?? ""].flatMap((a) => a.split(/[^a-z]+/)).filter(Boolean).map(stem));
  const known = (w: string) => NEUTRAL.has(w) || own.has(stem(w));
  const words = rest.toLowerCase().split(/[^a-z0-9%]+/).filter((w) => w.length > 1 && !/\d|%/.test(w));
  return words.filter((w, n) => {
    if (known(w)) return false;
    const exp = ABBREV[w]?.split(" ");
    if (exp && exp.every(known)) return false;
    if ((n === words.length - 1 || w.length >= 4) && w.length >= 2 && [...own, ...NEUTRAL].some((k) => k.length > w.length && k.startsWith(w))) return false;
    return true;
  });
}

const title = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** What you taught the app on this device: a line's key to a food id, or "not-food". */
export type Learned = Record<string, string>;
export const NOT_FOOD = "not-food";

/** A receipt line without its price, pack size or numbers, so the same product matches on any visit. */
export function lineKey(line: string): string {
  return line
    .toLowerCase()
    .replace(/-?£?\s?\d+\.\d{2}(\s+[a-z])?\s*$/g, " ")
    .replace(/\b\d+(\.\d+)?\s*(x\s*\d+(\.\d+)?\s*)?(kg|g|ml|cl|l|ltr|litre|pt|pints?|pk|pack)\b/g, " ")
    .replace(/[^a-z]+/g, " ")
    .trim();
}

export interface ParseResult {
  items: InventoryItem[];
  dropped: { line: string; why: string }[];
}

/**
 * Turn receipt text or a typed list into inventory items. Deterministic, so it
 * runs offline, in tests, and as the server's normaliser for LLM output.
 */
export function parseLines(input: string, source: InventoryItem["source"] = "receipt", learned: Learned = {}): ParseResult {
  const byLine = input.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const receiptLike = byLine.filter((l) => PRICE.test(l)).length >= 3;
  // typed lists may be comma separated; receipts never are
  const rawLines = receiptLike ? byLine : byLine.flatMap((l) => l.split(/,|;/)).map((l) => l.trim()).filter(Boolean);
  const items: InventoryItem[] = [];
  const dropped: ParseResult["dropped"] = [];
  // A product line carries words and a price. iPhone Live Text often reads a
  // receipt in columns instead (all names, then all prices): then no line has
  // both, and the header is whatever comes before the first food it knows.
  const isProductLine = (l: string) => PRICE.test(l) && /[a-z]{2}/i.test(l.replace(PRICE, "")) && !TILL.test(l);
  const columns = receiptLike && !rawLines.some(isProductLine);
  const firstPriced = receiptLike && !columns ? rawLines.findIndex((l) => PRICE.test(l) && !TILL.test(l)) : 0;
  let seenFood = false;
  let ended = false;
  let lastItem: InventoryItem | null = null; // the line above made this item; a dropped line clears it

  for (const [index, line] of rawLines.entries()) {
    const above = lastItem;
    lastItem = null;
    if (receiptLike && (index < firstPriced - (isItemWithoutPrice(rawLines, firstPriced) ? 1 : 0) || ended)) {
      dropped.push({ line, why: ended ? "footer" : "header" });
      continue;
    }
    if (receiptLike && /^(sub ?total|total|balance due)\b/i.test(line)) ended = /^total\b/i.test(line) || ended;
    // savings, discounts and refunds print a negative price
    if (receiptLike && /-\s?£?\s?\d+\.\d{2}\s*[a-z]?$/i.test(line)) {
      dropped.push({ line, why: "saving" });
      continue;
    }
    // "2 @ £0.45", "2 x 0.95" or "0.95 x 2" multiplies the line above
    const repeat =
      line.match(/^(\d+)\s*[@x×]\s*£?\d+\.\d{2}/i) ??
      (receiptLike ? line.match(/^(\d)\s*[@©®0oOxX×]\s*[£6€]?\s*\d+\.\d{2}\b/) ?? line.match(/^£?\d+\.\d{2}\s*[x×]\s*(\d{1,2})\b/i) : null);
    if (repeat) {
      if (above) scale(above, Number(repeat[1]));
      continue;
    }
    // "0.860 kg @ £0.80/kg" or "0.709 kg x 0.80 GBP/kg" weighs the line above
    const weighed = line.match(/^(\d+(?:\.\d+)?)\s*kg\s*[@x×]/i);
    if (weighed) {
      const prev = above;
      if (prev) {
        const g = Math.round(Number(weighed[1]) * 1000);
        Object.assign(prev, { quantity: g, unit: "g", grams: g });
        if (prev.foodId && prev.reason?.startsWith("No pack size")) Object.assign(prev, { uncertain: false, reason: undefined });
      }
      continue;
    }

    const lower = line.toLowerCase();
    if (/^[-=*_ ]+$/.test(line)) continue;
    if (TILL.test(line) || DATE_TIME.test(line)) {
      dropped.push({ line, why: "till line" });
      continue;
    }
    let body = line.replace(/@\s*£?\d+\.\d{2}\s*\/\s*kg/i, " ").replace(PRICE, " ").trim();
    if (!body) continue;
    const ocr = receiptLike ? fixOcrSize(body) : { text: body, odd: false };
    body = ocr.text;
    const taught = learned[lineKey(line)];
    if (taught === NOT_FOOD) {
      dropped.push({ line, why: "you said not food" });
      continue;
    }
    const nonFood = !taught && NON_FOOD.find((w) => new RegExp(`\\b${w}\\b`, "i").test(expand(body).text) || new RegExp(`\\b${w}\\b`, "i").test(lower));
    if (nonFood) {
      dropped.push({ line, why: "not food" });
      continue;
    }

    const { rest, qty, count } = parseQuantity(body);
    const { text: expanded, unknown } = expand(rest, receiptLike);
    const hit = taught && FOOD_BY_ID[taught] ? { food: FOOD_BY_ID[taught], alias: "" } : longer(matchFood(expanded), matchFood(rest)) ?? (receiptLike ? finishCutWord(expanded) : null);
    if (columns && !seenFood && !hit) {
      dropped.push({ line, why: "header" });
      continue;
    }
    if (hit) seenFood = true;

    const item: InventoryItem = {
      id: uid(),
      foodId: hit?.food.id ?? null,
      name: hit ? hit.food.name : source === "receipt" ? rest.trim().replace(/\s+/g, " ") : title(expanded.trim() || body.toLowerCase()),
      quantity: qty.quantity,
      unit: qty.unit,
      grams: qty.grams,
      uncertain: false,
      raw: line,
      source,
    };
    // a thing sold singly prints no size: one of it
    if (hit && receiptLike && item.quantity == null && hit.food.unitGrams) Object.assign(item, { quantity: 1, unit: "each", grams: null });
    if (hit && item.grams == null && item.unit === "each" && hit.food.unitGrams) item.grams = item.quantity! * hit.food.unitGrams;
    if (hit && item.quantity == null && hit.food.unitGrams && hit.food.unitName && source !== "receipt") {
      // typed "6 eggs": the leading count is the quantity
      if (count > 1) {
        item.quantity = count;
        item.unit = "each";
        item.grams = count * hit.food.unitGrams;
      }
    } else if (count > 1) scale(item, count);

    if (!hit) {
      item.uncertain = true;
      item.reason = "Not recognised. Type what it is, or remove it.";
    } else if (unknown.length && !taught) {
      item.uncertain = true;
      item.reason = `Guessed from "${unknown.join(" ").toUpperCase()}". Check it is ${hit.food.name.toLowerCase()}.`;
    } else if (!taught && leftover(rest, hit.food).length) {
      item.uncertain = true;
      item.reason = `Not sure this is ${hit.food.name.toLowerCase()}: "${leftover(rest, hit.food).join(" ").toUpperCase()}" may make it something else. Check it, or remove it.`;
    } else if (item.grams == null && source === "receipt") {
      item.uncertain = true;
      item.reason = "No pack size on the line. Add the amount.";
    } else if (receiptLike && item.unit === "g" && (item.grams ?? 0) > 3000) {
      item.uncertain = true;
      item.reason = `That is a lot for one line. Check it is ${describeQty(item)}.`;
    } else if (ocr.odd) {
      item.uncertain = true;
      item.reason = `The pack size was hard to read. Check it is ${describeQty(item)}.`;
    }
    items.push(item);
    lastItem = item;
  }
  return { items: mergeItems(items), dropped };
}

const longer = (a: ReturnType<typeof matchFood>, b: ReturnType<typeof matchFood>) => (a && b ? (b.alias.length > a.alias.length ? b : a) : a ?? b);

/**
 * Tills cut long names ("COTTAGE CHEES", "WHOLEWHEAT FUSILL"). If the last word
 * starts a known word, and every way of finishing it gives the same food, use it.
 */
function finishCutWord(text: string): ReturnType<typeof matchFood> {
  const words = text.trim().split(/\s+/);
  const last = words.at(-1) ?? "";
  if (last.length < 2 || vocab().has(last)) return null;
  const hits = [...vocab()].filter((v) => v.length > last.length && v.startsWith(last)).map((v) => matchFood([...words.slice(0, -1), v].join(" "))).filter((h) => h != null);
  return hits.length && hits.every((h) => h.food.id === hits[0].food.id) ? hits[0] : null;
}

/**
 * Photo text readers often see the G of "500G" as a 6 ("5006") and O as 0.
 * Only touches a line with no readable size. `odd` marks a size that is not a
 * round pack size after the fix, so the person checks it.
 */
export function fixOcrSize(body: string): { text: string; odd: boolean } {
  let text = body.replace(/\b(\d+(?:\.\d+)?)\s*[KX][G6]\b/gi, "$1KG").replace(/\b[\dOo]*\d[\dOo]*(?=(?:kg|g|ml|l)\b)/gi, (t) => t.replace(/[Oo]/g, "0"));
  if (/\d\s*(kg|g|ml|cl|l|ltr)\b/i.test(text)) return { text, odd: false };
  let odd = false;
  text = text
    .replace(/\b(\d+\s*x\s*)?(\d{2,4})6\b/i, (_m, multi: string | undefined, n: string) => {
      odd = Number(n) % 5 !== 0;
      return `${multi ?? ""}${n}G`;
    });
  return { text, odd };
}

/** The first product line can be a multi-buy whose price sits on the "2 @" line below it. */
function isItemWithoutPrice(lines: string[], firstPriced: number): boolean {
  return firstPriced > 0 && /^\d+\s*@|^\d+(\.\d+)?\s*kg\s*@/i.test(lines[firstPriced]);
}

function scale(item: InventoryItem, n: number) {
  if (item.quantity != null) item.quantity *= n;
  if (item.grams != null) item.grams *= n;
}

/** Combine lines that are the same food (two packs of chicken). */
export function mergeItems(items: InventoryItem[]): InventoryItem[] {
  const out: InventoryItem[] = [];
  for (const it of items) {
    // a line held for a tap stays on its own, so a guess never hides inside a sure item
    const same = it.foodId && !it.uncertain && out.find((o) => o.foodId === it.foodId && o.unit === it.unit && !o.uncertain);
    if (same) {
      same.quantity = same.quantity != null && it.quantity != null ? same.quantity + it.quantity : same.quantity ?? it.quantity;
      same.grams = same.grams != null && it.grams != null ? same.grams + it.grams : same.grams ?? it.grams;
      same.uncertain = same.uncertain || it.uncertain;
      same.reason = same.reason ?? it.reason;
    } else out.push({ ...it });
  }
  return out;
}

export function describeQty(it: Pick<InventoryItem, "quantity" | "unit" | "foodId">): string {
  if (it.quantity == null || it.unit == null) return "amount unknown";
  if (it.unit === "each") {
    const unitName = it.foodId ? FOOD_BY_ID[it.foodId]?.unitName : undefined;
    return `${it.quantity}${unitName ? ` ${unitName}${it.quantity === 1 ? "" : "s"}` : " each"}`;
  }
  if (it.unit === "g") return it.quantity >= 1000 ? `${+(it.quantity / 1000).toFixed(2)} kg` : `${Math.round(it.quantity)} g`;
  return it.quantity >= 1000 ? `${+(it.quantity / 1000).toFixed(3)} L` : `${Math.round(it.quantity)} ml`;
}
