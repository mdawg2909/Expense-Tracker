/** Food you do not eat. Whole groups, and single foods. A preference, not an allergy guarantee: brands vary. */
const MEAT = ["chicken-breast", "chicken-thigh", "beef-mince-5", "beef-mince-10", "ham", "turkey-mince"];
const FISH = ["salmon", "cod", "tuna-water", "prawns"];
const DAIRY = ["greek-yogurt-0", "milk-semi", "cheddar", "cottage-cheese", "feta", "mozzarella", "parmesan", "cream-cheese-light", "butter", "pesto", "naan"];
const EGG = ["eggs", "egg-noodles"];
/** Made with animal rennet as a rule. */
const RENNET = ["parmesan", "pesto"];

export interface Diet {
  id: string;
  label: string;
  foods: string[];
}

export const DIETS: Diet[] = [
  { id: "vegetarian", label: "Vegetarian", foods: [...MEAT, ...FISH, ...RENNET] },
  { id: "vegan", label: "Vegan", foods: [...MEAT, ...FISH, ...DAIRY, ...EGG, "honey"] },
  { id: "no-pork", label: "No pork", foods: ["ham"] },
  { id: "no-beef", label: "No beef", foods: ["beef-mince-5", "beef-mince-10"] },
  { id: "no-fish", label: "No fish", foods: FISH },
  { id: "no-dairy", label: "No dairy", foods: DAIRY },
  { id: "no-gluten", label: "No gluten", foods: ["white-bread", "wholemeal-bread", "wholewheat-pasta", "pasta", "tortilla-wraps", "couscous", "egg-noodles", "pitta", "naan", "muesli", "oats", "soy-sauce", "stock-cube"] },
  { id: "no-nuts", label: "No nuts", foods: ["cashews", "peanut-butter", "pesto", "muesli"] },
];

export function avoided(diets: string[], dislikes: string[]): Set<string> {
  return new Set([...DIETS.filter((d) => diets.includes(d.id)).flatMap((d) => d.foods), ...dislikes]);
}
