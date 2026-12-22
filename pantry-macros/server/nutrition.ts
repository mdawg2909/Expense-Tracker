import type { Macros } from "../shared/foods";

export interface NutritionHit {
  per100g: Macros;
  source: string; // shown to the user, e.g. "USDA FDC 171077: Chicken, broilers…"
}

type Fetch = typeof fetch;
const cache = new Map<string, NutritionHit | null>();

/**
 * USDA FoodData Central first (Foundation and SR Legacy: generic foods), then
 * Open Food Facts (packaged and branded foods). Returns null rather than guess.
 */
export async function lookupNutrition(query: string, opts: { fdcKey?: string; fetch?: Fetch } = {}): Promise<NutritionHit | null> {
  const key = query.trim().toLowerCase();
  if (cache.has(key)) return cache.get(key)!;
  const f = opts.fetch ?? fetch;
  let hit: NutritionHit | null = null;
  if (opts.fdcKey) hit = await fromFdc(key, opts.fdcKey, f).catch(() => null);
  if (!hit) hit = await fromOff(key, f).catch(() => null);
  cache.set(key, hit);
  return hit;
}

async function fromFdc(query: string, apiKey: string, f: Fetch): Promise<NutritionHit | null> {
  const url = new URL("https://api.nal.usda.gov/fdc/v1/foods/search");
  url.searchParams.set("query", query);
  url.searchParams.set("dataType", "Foundation,SR Legacy");
  url.searchParams.set("pageSize", "3");
  url.searchParams.set("api_key", apiKey);
  const res = await f(url, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) return null;
  const body = (await res.json()) as { foods?: { fdcId: number; description: string; foodNutrients: { nutrientNumber?: string; value?: number }[] }[] };
  for (const food of body.foods ?? []) {
    const n = (num: string) => food.foodNutrients.find((x) => x.nutrientNumber === num)?.value;
    const protein = n("203");
    const fat = n("204");
    const carbs = n("205");
    if (protein == null || fat == null || carbs == null) continue;
    // Foundation foods often carry Atwater energy (957/958) instead of 208
    const kcal = n("208") ?? n("958") ?? n("957") ?? protein * 4 + carbs * 4 + fat * 9;
    return { per100g: { kcal, protein, carbs, fat }, source: `USDA FDC ${food.fdcId}: ${food.description}` };
  }
  return null;
}

async function fromOff(query: string, f: Fetch): Promise<NutritionHit | null> {
  const url = new URL("https://world.openfoodfacts.org/cgi/search.pl");
  url.searchParams.set("search_terms", query);
  url.searchParams.set("search_simple", "1");
  url.searchParams.set("json", "1");
  url.searchParams.set("page_size", "5");
  url.searchParams.set("fields", "code,product_name,nutriments");
  const res = await f(url, { signal: AbortSignal.timeout(6000), headers: { "User-Agent": "PantryMacros/1.0 (personal nutrition app)" } });
  if (!res.ok) return null;
  const body = (await res.json()) as { products?: { code: string; product_name?: string; nutriments?: Record<string, number> }[] };
  for (const p of body.products ?? []) {
    const m = p.nutriments ?? {};
    const protein = m["proteins_100g"];
    const carbs = m["carbohydrates_100g"];
    const fat = m["fat_100g"];
    const kcal = m["energy-kcal_100g"];
    if ([protein, carbs, fat, kcal].some((v) => typeof v !== "number")) continue;
    return { per100g: { kcal, protein, carbs, fat }, source: `Open Food Facts ${p.code}: ${p.product_name ?? query}` };
  }
  return null;
}
