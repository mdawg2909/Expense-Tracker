/** Words that promise a food, so a description never offers what is not in the pan. */
const SAYS: [RegExp, string[]][] = [
  [/\bchicken\b/i, ["chicken-breast", "chicken-thigh"]],
  [/\b(beef|mince)\b/i, ["beef-mince-5", "beef-mince-10", "turkey-mince"]],
  [/\bturkey\b/i, ["turkey-mince"]],
  [/\bham\b/i, ["ham"]],
  [/\bsalmon\b/i, ["salmon"]],
  [/\bcod\b/i, ["cod"]],
  [/\btuna\b/i, ["tuna-water"]],
  [/\bprawns?\b/i, ["prawns"]],
  [/\beggs?\b(?! (?:fried )?(?:noodle|rice))/i, ["eggs"]],
  [/\byog(?:h)?urt\b/i, ["greek-yogurt-0"]],
  [/\bcheddar\b/i, ["cheddar"]],
  [/\bfeta\b/i, ["feta"]],
  [/\bmozzarella\b/i, ["mozzarella"]],
  [/\bparmesan\b/i, ["parmesan"]],
  [/\bchees[ey]\b/i, ["cheddar", "feta", "mozzarella", "parmesan", "cottage-cheese", "cream-cheese-light"]],
  [/\b(?<!coconut )milk\b/i, ["milk-semi"]],
  [/\b(?<!peanut |nut )butter\b/i, ["butter"]],
  [/\bcashews?\b/i, ["cashews"]],
  [/\bpeanut\b/i, ["peanut-butter"]],
  [/\bpesto\b/i, ["pesto"]],
  [/\bhoney\b/i, ["honey"]],
  [/\bcoriander\b/i, ["coriander", "spices"]],
];

/** Drop the sentences that name a food the recipe does not hold. */
export function honest(summary: string, foods: Set<string>): string {
  return (summary.match(/[^.!?]+[.!?]*\s*/g) ?? []).filter((s) => SAYS.every(([re, ids]) => !re.test(s) || ids.some((id) => foods.has(id)))).join("").trim();
}
