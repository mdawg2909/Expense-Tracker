/**
 * Seven till layouts, from how UK supermarket receipts are laid out: where the
 * price sits, VAT letters, how multibuys and weighed items print, savings lines
 * and footers. Store details are invented.
 */
export type Rng = () => number;

export interface Line {
  name: string; // already styled for the chain
  size: string; // "" when none is printed
  price: number; // for one
  count: number; // multibuy count, 1 for a single
}

export interface Chain {
  id: string;
  width: number;
  header: (r: Rng) => string[];
  style: (name: string, r: Rng) => string; // case, own-brand prefix, truncation
  item: (l: Line) => string[];
  weighed: (name: string, kg: number, perKg: number) => string[];
  saving: (r: Rng) => string | null;
  footer: (total: number, r: Rng) => string[];
}

const money = (n: number, pound = true) => `${n < 0 ? "-" : ""}${pound ? "£" : ""}${Math.abs(n).toFixed(2)}`;
const row = (width: number, left: string, right: string) => {
  const gap = Math.max(1, width - left.length - right.length);
  return left + " ".repeat(gap) + right;
};
const centre = (width: number, s: string) => " ".repeat(Math.max(0, Math.floor((width - s.length) / 2))) + s;
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n).trimEnd() : s);
const pick = <T,>(r: Rng, xs: T[]) => xs[Math.floor(r() * xs.length)];
const date = (r: Rng) => `${String(1 + Math.floor(r() * 28)).padStart(2, "0")}/${String(1 + Math.floor(r() * 12)).padStart(2, "0")}/2026`;
const time = (r: Rng) => `${String(8 + Math.floor(r() * 13)).padStart(2, "0")}:${String(Math.floor(r() * 60)).padStart(2, "0")}`;
const card = (r: Rng) => String(1000 + Math.floor(r() * 9000));
const withSize = (l: Line) => (l.size ? `${l.name} ${l.size}` : l.name);

export const CHAINS: Chain[] = [
  {
    id: "tesco",
    width: 40,
    header: (r) => [centre(40, "TESCO"), centre(40, "Superstore"), centre(40, `Store ${100 + Math.floor(r() * 900)}`), ""],
    style: (n, r) => cut((r() < 0.3 ? "TESCO " : "") + n.toUpperCase(), 26),
    item: (l) => (l.count > 1 ? [withSize(l), row(40, `  ${l.count} x ${money(l.price)}`, money(l.price * l.count))] : [row(40, withSize(l), money(l.price))]),
    weighed: (n, kg, p) => [n, row(40, `  ${kg.toFixed(3)} kg @ ${money(p)}/kg`, money(kg * p))],
    saving: (r) => (r() < 0.5 ? row(40, "Clubcard Price Saving", money(-(0.25 + Math.floor(r() * 6) * 0.25))) : null),
    footer: (t, r) => ["", row(40, "TOTAL", money(t)), row(40, "CARD", money(t)), `VISA ************${card(r)}`, "", `Clubcard points this visit ${Math.floor(t)}`, `${date(r)} ${time(r)}  ST ${1000 + Math.floor(r() * 9000)}`],
  },
  {
    id: "sainsburys",
    width: 40,
    header: (r) => [centre(40, "Sainsbury's Supermarkets Ltd"), centre(40, `Local ${pick(r, ["Holloway", "Kennington", "Didsbury", "Moseley"])}`), ""],
    style: (n, r) => cut((r() < 0.35 ? "JS " : "") + n.toUpperCase(), 24),
    item: (l) => Array.from({ length: l.count }, () => row(40, withSize(l), money(l.price, false))),
    weighed: (n, kg, p) => [row(40, n, money(kg * p, false)), `  ${kg.toFixed(3)}kg @ £${p.toFixed(2)}/kg`],
    saving: (r) => (r() < 0.5 ? row(40, "NECTAR PRICE SAVING", money(-(0.3 + Math.floor(r() * 5) * 0.2), false)) : null),
    footer: (t, r) => ["", row(40, `${Math.floor(3 + r() * 30)} BALANCE DUE`, money(t, false)), row(40, "MASTERCARD", money(t, false)), "", "NECTAR POINTS EARNED", `${date(r)} ${time(r)}`],
  },
  {
    id: "asda",
    width: 38,
    header: (r) => [centre(38, "ASDA"), centre(38, `ASDA ${pick(r, ["Leeds", "Hulme", "Walsall", "Bristol"])}`), centre(38, "Tel 0000 000000"), ""],
    style: (n, r) => cut((r() < 0.4 ? "ASDA " : "") + n.toUpperCase(), 22),
    item: (l) => (l.count > 1 ? [row(38, withSize(l), money(l.price * l.count, false)), `   ${l.count} @ ${money(l.price, false)}`] : [row(38, withSize(l), money(l.price, false))]),
    weighed: (n, kg, p) => [row(38, n, money(kg * p, false)), `   ${kg.toFixed(3)} kg @ ${p.toFixed(2)} /kg`],
    saving: (r) => (r() < 0.3 ? row(38, "ROLLBACK SAVING", money(-0.5, false)) : null),
    footer: (t, r) => ["", row(38, `${Math.floor(3 + r() * 30)} BALANCE DUE`, money(t, false)), row(38, "DEBIT CARD", money(t, false)), row(38, "CHANGE", "0.00"), `${date(r)} ${time(r)} 0${Math.floor(r() * 9)} ${Math.floor(r() * 900)}`],
  },
  {
    id: "aldi",
    width: 36,
    header: (r) => [centre(36, "ALDI STORES"), centre(36, pick(r, ["Ashton", "Chorlton", "Swindon", "Hove"])), centre(36, "GBP"), ""],
    style: (n) => cut(n.toUpperCase(), 22),
    item: (l) => (l.count > 1 ? [row(36, withSize(l), `${(l.price * l.count).toFixed(2)} A`), `  ${l.count} x ${l.price.toFixed(2)}`] : [row(36, withSize(l), `${l.price.toFixed(2)} A`)]),
    weighed: (n, kg, p) => [row(36, n, `${(kg * p).toFixed(2)} A`), `  ${kg.toFixed(3)} kg x ${p.toFixed(2)} GBP/kg`],
    saving: () => null,
    footer: (t, r) => ["", row(36, "TOTAL", t.toFixed(2)), row(36, "Card", t.toFixed(2)), "", row(36, "A 0.00%", "0.00"), `${date(r)} ${time(r)}`, "THANK YOU FOR SHOPPING AT ALDI"],
  },
  {
    id: "lidl",
    width: 36,
    header: (r) => [centre(36, "Lidl"), centre(36, pick(r, ["Stockport Rd", "Old Kent Rd", "Kirkstall"])), ""],
    style: (n) => cut(n.replace(/\b([A-Z])([A-Z]+)\b/g, (_, a: string, b: string) => a + b.toLowerCase()), 24),
    item: (l) => (l.count > 1 ? [row(36, withSize(l), `${(l.price * l.count).toFixed(2)} A`), `  ${l.price.toFixed(2)} x ${l.count}`] : [row(36, withSize(l), `${l.price.toFixed(2)} A`)]),
    weighed: (n, kg, p) => [row(36, n, `${(kg * p).toFixed(2)} A`), `  ${kg.toFixed(3)} kg x ${p.toFixed(2)} GBP/kg`],
    saving: (r) => (r() < 0.4 ? row(36, "Lidl Plus discount", (-(0.2 + Math.floor(r() * 4) * 0.2)).toFixed(2)) : null),
    footer: (t, r) => ["", row(36, "TOTAL", t.toFixed(2)), row(36, "Card", t.toFixed(2)), "", "VAT  A  0.00%", `${date(r)} ${time(r)}`],
  },
  {
    id: "mands",
    width: 38,
    header: (r) => [centre(38, "M&S"), centre(38, "EST. 1884"), centre(38, pick(r, ["Simply Food", "Foodhall"])), ""],
    style: (n) => cut(n.replace(/\b([A-Z])([A-Z]+)\b/g, (_, a: string, b: string) => a + b.toLowerCase()), 26),
    item: (l) => (l.count > 1 ? [row(38, withSize(l), money(l.price * l.count)), `  ${l.count} @ ${money(l.price)}`] : [row(38, withSize(l), money(l.price))]),
    weighed: (n, kg, p) => [row(38, n, money(kg * p)), `  ${kg.toFixed(3)}kg @ ${money(p)}/kg`],
    saving: (r) => (r() < 0.3 ? row(38, "SPARKS OFFER", money(-1)) : null),
    footer: (t, r) => ["", row(38, "BALANCE TO PAY", money(t)), row(38, "CONTACTLESS", money(t)), "", `${date(r)} ${time(r)}`, "Thank you for shopping at M&S"],
  },
  {
    id: "coop",
    width: 38,
    header: (r) => [centre(38, "Co-op Food"), centre(38, pick(r, ["Fallowfield", "Leith", "Headingley"])), ""],
    style: (n, r) => cut((r() < 0.3 ? "CO-OP " : "") + n.toUpperCase(), 24),
    item: (l) => (l.count > 1 ? [row(38, withSize(l), money(l.price * l.count)), `   ${l.count} @ ${money(l.price)}`] : [row(38, withSize(l), money(l.price))]),
    weighed: (n, kg, p) => [row(38, n, money(kg * p)), `   ${kg.toFixed(3)} kg @ ${money(p)}/kg`],
    saving: (r) => (r() < 0.5 ? row(38, "MEMBER PRICE SAVING", money(-(0.25 + Math.floor(r() * 4) * 0.25))) : null),
    footer: (t, r) => ["", row(38, "TOTAL", money(t)), row(38, "VISA DEBIT", money(t)), "", "MEMBERSHIP REWARD EARNED", `${date(r)} ${time(r)}`],
  },
];
