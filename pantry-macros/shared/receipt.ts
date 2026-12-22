import { FOOD_BY_ID, FOODS, matchFood } from "./foods";
import { spiceIn } from "./spices";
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
  semskimd: "semi skimmed milk", semskim: "semi skimmed milk", biscu: "biscuits", bisc: "biscuits",
  pb: "peanut butter", olv: "olive", oliv: "olive", evoo: "extra virgin olive oil", btr: "butter",
};

// Words in a line that say it is not something you eat.
const NON_FOOD = [
  "carrier bag", "bag for life", "bag", "washing up", "washing-up", "detergent", "bleach", "shower gel", "shwr gel", "shampoo", "conditioner", "toothpaste",
  "deodorant", "deo", "toilet roll", "toilet tissue", "loo roll", "kitchen roll", "bin bags", "foil", "cling film", "batteries", "nappies", "tissues",
  "cleaner", "sponge", "bin liners", "liners", "capsules", "non bio", "light bulb", "fabric", "laundry", "dishwasher", "razor", "hand wash", "handwash", "lynx", "magazine", "card", "stamps", "lottery",
];
// Food you buy but would not cook with: drinks, sweets and snacks. Left out with
// its own reason, so a receipt full of them does not fill the pantry.
const NOT_COOKING = [
  "orange juice", "apple juice", "fruit juice", "juice drink", "smoothie", "tea", "tea bags", "teabags", "coffee", "cola", "lemonade", "energy drink", "fizzy",
  "squash drink", "wine", "beer", "lager", "cider", "biscuits", "custard creams", "digestives", "bourbons", "cookies", "crisps", "chocolate", "sweets", "doughnuts", "cake",
];
// Till lines that are not products at all.
const TILL = /\b(sub ?total|total|balance|change|cash|visa|mastercard|debit|credit|contactless|card ending|auth|merchant|vat|saving|savings|promotion|multibuy|discount|points|loyalty|reward|receipt|thank|items?\b.*sold|tel\b|store\b|served by|till\b|\bop\s+\d|refund|amount due|reg\b|pan\b|aid\b)/i;
const DATE_TIME = /\b\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\b|\b\d{1,2}:\d{2}\b/;
// a price, with a comma for the point as iPhone Live Text sometimes reads it ("1,42 A")
const PRICE = /-?£?\s?\d+[.,]\d{2}\s*[a-z]?$/i;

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

/** One letter changed, added or missing: "chin" and "chkn", "reef" and "beef", "spaghettic" and "spaghetti". */
function oneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1 || a === b) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

/**
 * A photo reader's one-letter slip: the one known word a letter away, as it
 * expands. Never for a word that is only a plural or a cut-off of a known one,
 * which the matcher already reads.
 */
function ocrNeighbour(w: string): string | null {
  if (w.length < 4 || vocab().has(w) || NEUTRAL.has(w)) return null;
  if ([w + "s", w + "es", stem(w)].some((v) => vocab().has(v)) || [...vocab()].some((v) => v.length > w.length && v.startsWith(w))) return null;
  const words = [...vocab()].filter((k) => k.length >= 4 && oneEdit(k, w));
  // the first letter is rarely the misread one, so "chin" is "chkn" before it is "thin"
  const sameStart = words.filter((k) => k[0] === w[0]);
  const near = new Set((sameStart.length ? sameStart : words).map((k) => ABBREV[k] ?? k));
  return near.size === 1 ? [...near][0] : null;
}

const SIZE_TOKEN = /^(\d+(\.\d+)?(x\d+(\.\d+)?)?(kg|[kx][g6]|p[1il]|g|ml|cl|l|ltr|litre|pt|pints?|pk|pack|%)?|x\d+|pk\d+)$/i;
const knownWord = (t: string) => {
  const w = t.toLowerCase();
  return vocab().has(w) || NEUTRAL.has(w) || w in ABBREV;
};

/**
 * What a photo reader adds around a product name: a stray mark before it
 * ("#9", "al"), anything after a ruled line ("|"), and broken price text after
 * it ("a2 A", "LU A290A", "1,794 [8"). Sizes and counts stay.
 */
export function trimNoise(body: string): string {
  // a price in the middle ends the name; what follows is the tax letter and marks
  const cut = body.split("|")[0].replace(/^(.*[a-z]{3}.*?)\s£?\d{1,3}[.,]\d{2}(?![\d%])(?!\s*(kg|g|ml|cl|l)\b).*$/i, "$1");
  // past a wide gap comes the price column: only a size or a word it knows belongs to the name
  const [name, ...columns] = (/[a-z]{2}/i.test(cut) ? cut : body).trim().split(/\s{3,}/);
  const kept = /[a-z]{3}/i.test(name) ? columns.flatMap((c) => c.split(/\s+/)).filter((t) => (SIZE_TOKEN.test(t) && /[a-z%]/i.test(t)) || (t.length > 2 && knownWord(t))) : columns;
  const words = [name, ...kept].join(" ").split(/\s+/).filter(Boolean);
  // "89", "98°": a line's edge read as digits; nobody buys 89 of a thing
  if (words.length > 1 && /^\d{2,3}\W?$/.test(words[0]) && parseInt(words[0], 10) > 30 && /^[a-z]{3}/i.test(words[1])) words.shift();
  if (words.length > 1 && words[0].length <= 3 && !/^\d+$/.test(words[0]) && !knownWord(words[0].replace(/[^a-z]/gi, "")) && words.slice(1).some((w) => /[a-z]{3}/i.test(w))) words.shift();
  let trimmed = false;
  while (words.length > 1) {
    const t = words.at(-1)!;
    const junk = /^[^a-z0-9]+$/i.test(t) || (!SIZE_TOKEN.test(t) && (/\d/.test(t) || (t.length <= 2 && !knownWord(t)))) || (trimmed && /^\d$/.test(t));
    if (!junk) break;
    words.pop();
    trimmed = true;
  }
  return words.join(" ");
}

/** A till that runs words together, "BakedBeansInTomSauce", read as words. Two parts stay ("SemSkimd"). */
const splitJoined = (t: string) => t.replace(/\b[A-Za-z]*[a-z][A-Z][A-Za-z]*\b/g, (w) => {
  const parts = w.split(/(?<=[a-z])(?=[A-Z])/);
  return parts.length >= 3 ? parts.join(" ") : w;
});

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
        return near;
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
  "turkey-mince": "breast", spices: "ground dried mild hot sweet leaf leaves chinese powder", lentils: "split", honey: "clear set squeezy runny", "peanut-butter": "smooth crunchy", butter: "salted unsalted spreadable",
  spinach: "leaf", apples: "gala braeburn pink lady jazz granny smith royal cox", avocado: "ripe ripen", "olive-oil": "virgin pure", mushrooms: "closed cup chestnut button white",
  lemon: "unwaxed waxed", muesli: "fruit nut swiss style crunchy", "baked-beans": "tomato sauce", "white-bread": "soft sliced toastie", ham: "smoked cooked honey roast wafer thin sliced", "basmati-rice": "easy cook", "soy-sauce": "dark light", feta: "greek pdo cheese", potatoes: "white maris piper king edward baking", quinoa: "white",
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
    .replace(/-?£?\s?\d+[.,]\d{2}(\s+[a-z])?\s*$/g, " ")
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
  // a photo reader often breaks the price's ending ("0.474 §"), so a money-like number anywhere counts too
  const MONEY = /(^|\s)£?\d+[.,]\d{2,3}(?!\s*(kg|g|ml|cl|l)\b)/i;
  const receiptLike = byLine.filter((l) => PRICE.test(l)).length >= 3 || byLine.filter((l) => MONEY.test(l)).length >= 4;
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
  // where the products start: at the first price, or a little above it when a photo lost a food's own price
  let start = firstPriced - (isItemWithoutPrice(rawLines, firstPriced) ? 1 : 0);
  while (receiptLike && start > 0 && firstPriced - start < 3 && lostItsPrice(rawLines[start - 1])) start--;
  let seenFood = false;
  let ended = false;
  let lastItem: InventoryItem | null = null; // the line above made this item; a dropped line clears it

  for (const [index, line] of rawLines.entries()) {
    const above = lastItem;
    lastItem = null;
    if (receiptLike && (index < start || ended)) {
      dropped.push({ line, why: ended ? "footer" : "header" });
      continue;
    }
    if (receiptLike && /^(sub ?total|total|balance due)\b/i.test(line)) ended = /^total\b/i.test(line) || ended;
    // savings, discounts and refunds print a negative price
    if (receiptLike && /-\s?£?\s?\d+[.,]\d{2}\s*[a-z]?$/i.test(line)) {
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
        Object.assign(prev, { quantity: g, unit: "g", grams: g, note: undefined });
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
    if (receiptLike) body = splitJoined(trimNoise(body));
    if (!body) continue;
    if (receiptLike && !/[a-z]{2}/i.test(body)) {
      dropped.push({ line, why: "could not read" });
      continue;
    }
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
    const treat = !taught && NOT_COOKING.find((w) => new RegExp(`\\b${w}\\b`, "i").test(expand(body).text));
    if (treat) {
      dropped.push({ line, why: "not for cooking" });
      continue;
    }

    const { rest, qty, count } = parseQuantity(body);
    const { text: expanded, unknown } = expand(rest, receiptLike);
    const hit = taught && FOOD_BY_ID[taught] ? { food: FOOD_BY_ID[taught], alias: "" } : longer(matchFood(expanded), matchFood(rest)) ?? (receiptLike ? finishCutWord(expanded) : null);
    if (columns && !seenFood && !hit) {
      dropped.push({ line, why: "header" });
      continue;
    }
    // on a receipt whose products carry prices, a line with neither a price nor a food is the reader's noise
    if (receiptLike && !columns && !hit && !PRICE.test(line)) {
      dropped.push({ line, why: "could not read" });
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
    if (item.foodId === "spices") item.name = spiceIn(expanded)?.name ?? item.name; // which jar it is
    // no size printed: the usual pack, said so; a thing sold singly is one of it
    if (hit && receiptLike && item.quantity == null) {
      const { pack, packEach, unitGrams } = hit.food;
      if (packEach && unitGrams) Object.assign(item, { quantity: packEach, unit: "each", grams: packEach * unitGrams });
      else if (pack) Object.assign(item, { quantity: pack, unit: "g", grams: pack });
      else if (unitGrams) Object.assign(item, { quantity: 1, unit: "each", grams: null });
      if (pack || packEach) item.note = `Usual pack size, ${describeQty(item)}. Change it if yours was different.`;
    }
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
  let text = body.replace(/\b(\d+(?:\.\d+)?)\s*[KX][G6]\b/gi, "$1KG").replace(/\b(\d)P[1Il]\b/g, "$1PT").replace(/\b[\dOo]*\d[\dOo]*(?=(?:kg|g|ml|l)\b)/gi, (t) => t.replace(/[Oo]/g, "0"));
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

/** A food in the name column with only marks where its price should be. */
function lostItsPrice(line: string): boolean {
  const [name, ...rest] = line.split("|")[0].trim().split(/\s{5,}/);
  return rest.length > 0 && !TILL.test(line) && !!matchFood(expand(splitJoined(name), true).text);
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
    const same = it.foodId && !it.uncertain && out.find((o) => o.foodId === it.foodId && o.unit === it.unit && !o.uncertain && (o.foodId !== "spices" || o.name === it.name));
    if (same) {
      same.quantity = same.quantity != null && it.quantity != null ? same.quantity + it.quantity : same.quantity ?? it.quantity;
      same.grams = same.grams != null && it.grams != null ? same.grams + it.grams : same.grams ?? it.grams;
      same.uncertain = same.uncertain || it.uncertain;
      same.reason = same.reason ?? it.reason;
      same.note = same.note ?? it.note;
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
