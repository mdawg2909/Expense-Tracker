import { FOOD_BY_ID, matchFood } from "../shared/foods";
import { parseLines } from "../shared/receipt";
import { finishRecipe, rank, suggestRecipes, type DraftIngredient } from "../shared/recipes";
import { PantryRequest, RecipeIdeas, RecipeIdeasJsonSchema, ScanOutput, ScanOutputJsonSchema, RecipesRequest, type ApiError } from "../shared/schemas";
import type { InventoryItem, Recipe } from "../shared/types";
import { LlmInvalidError, type JsonModel } from "./llm";
import { LocalAiError } from "./local";
import { lookupNutrition } from "./nutrition";
import type { z } from "zod";

export interface Deps {
  model: JsonModel | null;
  fdcKey?: string;
  fetch?: typeof fetch;
}

export type Result = { status: number; body: unknown };

const fail = (status: number, code: ApiError["error"]["code"], message: string, fix: string): Result => ({ status, body: { error: { code, message, fix } } satisfies ApiError });

const QUALITY_FIX: Record<string, string> = {
  blurry: "Hold the phone about 20 cm away, tap the text to focus, and keep still for a second.",
  too_dark: "Turn on a light or move nearer a window, then retake.",
  glare: "Tilt the receipt or packet slightly so the light does not reflect off it.",
  cropped: "Step back so the whole receipt or shelf fits in the frame. Long receipts can go in two photos.",
  too_far: "Move closer so the labels fill most of the frame.",
  not_food: "Photograph a grocery receipt, a fridge or cupboard shelf, or ingredients on a counter.",
  other: "Retake the photo in good light, or type the items instead.",
};

export async function handle(raw: unknown, deps: Deps): Promise<Result> {
  const parsed = PantryRequest.safeParse(raw);
  if (!parsed.success) return fail(400, "bad_request", "The request was not in the expected shape.", "Update the app and try again.");
  const req = parsed.data;
  if (req.action === "status") return { status: 200, body: { ai: !!deps.model } }; // does this server have an AI for photos and ideas
  if (req.action === "recipes") return recipes(req, deps);
  return scan(req, deps);
}

/* ------------------------------------------------------------------ scan */

const SCAN_SYSTEM = `You read photos of UK grocery receipts, fridges, cupboards and raw ingredients, and list the food in them.
Rules:
- Receipts: one item per product line. Expand till abbreviations into plain generic names ("CHKN BRST FLTS 1KG" -> name "chicken breast", quantity 1000, unit "g"). Keep the line exactly as printed in raw_text.
- Mark is_food false for non-food lines (bags, cleaning, toiletries) and leave out totals, payments, savings and headers entirely.
- Multi-buy lines ("2 @ £0.45") multiply the product above. Loose produce weighed in kg becomes grams.
- Photos of food: name each distinct food you can see with a pack size if a label shows it, otherwise a count with unit "each", otherwise null.
- Names are generic foods a nutrition database would know (no brands).
- confidence is "high" only when you can read or see it clearly. Use note to say what to check.
- If the image is too blurry, dark, cropped or not of food to read reliably, set image_quality.usable false, name the problem, and give one sentence of advice.
Never invent items you cannot see.`;

async function scan(req: Extract<z.infer<typeof PantryRequest>, { action: "scan" }>, deps: Deps): Promise<Result> {
  // Typed lists and pasted receipt text: the deterministic parser is enough.
  if (req.text && !req.image) {
    const { items, dropped } = parseLines(req.text, /£\d/.test(req.text) ? "receipt" : "typed");
    await attachNutrition(items, deps);
    return { status: 200, body: { items, dropped, kind: "list", via: "parser" } };
  }
  if (!deps.model) return fail(503, "not_configured", "No receipt text found in this photo.", "For a receipt, lay it flat in good light and fill the frame with it. For a fridge or loose food, tap Type or paste and list what you have.");

  let out: ScanOutput;
  try {
    out = await deps.model.json({
      system: SCAN_SYSTEM,
      content: [
        { type: "image", source: { type: "base64", media_type: req.image!.mediaType, data: req.image!.data } },
        { type: "text", text: req.text ? `Context from the user: ${req.text}` : "List the food in this photo." },
      ],
      schema: ScanOutputJsonSchema as unknown as Record<string, unknown>,
      validate: ScanOutput,
    });
  } catch (e) {
    return modelFailure(e, "Your photo is kept. Tap retry, or type the items instead.");
  }

  const q = out.image_quality;
  const food = out.items.filter((i) => i.is_food);
  if (!q.usable || food.length === 0) {
    const problem = !q.usable ? q.problem : "not_food";
    return fail(422, "image_unusable", !q.usable ? `This photo is ${problem.replace("_", " ")}.` : "No food found in this photo.", q.advice || QUALITY_FIX[problem] || QUALITY_FIX.other);
  }

  const items: InventoryItem[] = food.map((i) => {
    const hit = matchFood(i.name) ?? matchFood(parseLines(i.raw_text, "photo").items[0]?.name ?? "");
    const fallback = parseLines(i.raw_text, out.kind === "receipt" ? "receipt" : "photo").items[0];
    const quantity = i.quantity ?? fallback?.quantity ?? null;
    const unit = i.unit ?? fallback?.unit ?? null;
    const unitGrams = hit?.food.unitGrams;
    const grams = quantity == null ? null : unit === "each" ? (unitGrams ? quantity * unitGrams : null) : quantity;
    const uncertain = i.confidence !== "high" || !hit;
    return {
      id: Math.random().toString(36).slice(2, 10),
      foodId: hit?.food.id ?? null,
      name: hit?.food.name ?? i.name.replace(/^\w/, (c) => c.toUpperCase()),
      quantity,
      unit,
      grams,
      uncertain,
      reason: uncertain ? i.note || (hit ? "Low confidence read. Check the name and amount." : "Not in the nutrition table. Check the name.") : undefined,
      raw: i.raw_text,
      source: out.kind === "receipt" ? "receipt" : "photo",
    };
  });
  await attachNutrition(items, deps);
  return { status: 200, body: { items, dropped: out.items.filter((i) => !i.is_food).map((i) => ({ line: i.raw_text, why: "not food" })), kind: out.kind, via: "vision" } };
}

/** Items the bundled table does not know get live USDA / Open Food Facts values. */
async function attachNutrition(items: InventoryItem[], deps: Deps) {
  await Promise.all(
    items.map(async (it) => {
      if (it.foodId) {
        if (deps.fdcKey) {
          const live = await lookupNutrition(FOOD_BY_ID[it.foodId].usda, { fdcKey: deps.fdcKey, fetch: deps.fetch });
          if (live?.source.startsWith("USDA")) Object.assign(it, { per100g: live.per100g, nutritionSource: live.source });
        }
        return;
      }
      const hit = await lookupNutrition(it.name, { fdcKey: deps.fdcKey, fetch: deps.fetch });
      if (hit) Object.assign(it, { per100g: hit.per100g, nutritionSource: hit.source });
    }),
  );
}

/* --------------------------------------------------------------- recipes */

const RECIPE_SYSTEM = `You suggest home-cooked recipes for one person who trains and cooks after work.
Use only ingredients from their inventory and staples. Ingredients marked "extra" must be bought: use none unless extras are allowed, and never more than the limit.
Give grams per single serving. Mark the main protein, carb and fat sources adjustable: true so portions can be scaled to hit the target; vegetables and seasonings adjustable: false.
Do not state nutrition numbers; they are calculated separately from USDA data.
Steps are short and plain. Give minutes on any step that needs a timer.`;

type RecipesReq = z.infer<typeof RecipesRequest>;

async function recipes(req: RecipesReq, deps: Deps): Promise<Result> {
  const inventory = req.inventory.map((i, n) => ({ id: String(n), foodId: i.foodId, name: i.name, grams: i.grams, per100g: i.per100g, quantity: i.grams, unit: "g" as const, uncertain: false, source: "manual" as const }));
  const engine = { inventory, staples: req.staples, target: req.target, tolerance: req.tolerance, allowExtras: req.allowExtras };
  const local = suggestRecipes(engine);
  if (!deps.model) return { status: 200, body: { recipes: local.slice(0, 12), via: "local" } };

  const maxExtras = req.allowExtras ? 3 : 0;
  const invIds = new Set(inventory.map((i) => i.foodId).filter(Boolean));
  const invNames = inventory.map((i) => i.name.toLowerCase());
  const known = (name: string, ids: Set<string | null>, names: string[]) => {
    const hit = matchFood(name);
    return (hit && ids.has(hit.food.id)) || names.some((n) => n.includes(name.toLowerCase()) || name.toLowerCase().includes(n));
  };
  const stapleIds = new Set<string | null>(req.staples);
  const stapleNames = req.staples.map((s) => FOOD_BY_ID[s]?.name.toLowerCase()).filter(Boolean) as string[];

  let ideas: RecipeIdeas;
  try {
    ideas = await deps.model.json({
      system: RECIPE_SYSTEM,
      content: [
        {
          type: "text",
          text: JSON.stringify({
            inventory: inventory.map((i) => ({ name: i.name, grams_available: i.grams })),
            staples: req.staples.map((s) => FOOD_BY_ID[s]?.name ?? s),
            target_per_serving: { kcal: Math.round(req.target.kcal), protein_g: Math.round(req.target.protein), carbs_g: Math.round(req.target.carbs), fat_g: Math.round(req.target.fat) },
            extras_allowed: maxExtras,
            want: "4 varied recipes",
          }),
        },
      ],
      schema: RecipeIdeasJsonSchema as unknown as Record<string, unknown>,
      validate: RecipeIdeas,
      check: (v) =>
        v.recipes.flatMap((r, ri) => {
          const issues: string[] = [];
          const extras = new Set(r.ingredients.filter((i) => i.source === "extra").map((i) => i.name.toLowerCase()));
          if (extras.size > maxExtras) issues.push(`recipes.${ri}: uses ${extras.size} extras; the limit is ${maxExtras}`);
          r.ingredients.forEach((i, ii) => {
            if (i.source === "inventory" && !known(i.name, invIds, invNames)) issues.push(`recipes.${ri}.ingredients.${ii}: "${i.name}" is not in the inventory`);
            if (i.source === "staple" && !known(i.name, stapleIds, stapleNames)) issues.push(`recipes.${ri}.ingredients.${ii}: "${i.name}" is not a staple; mark it extra or drop it`);
          });
          return issues;
        }),
    });
  } catch (e) {
    const failure = modelFailure(e, "");
    return { status: 200, body: { recipes: local.slice(0, 12), via: "local", warning: (failure.body as ApiError).error.message } };
  }

  const fromModel: Recipe[] = [];
  for (const [ri, idea] of ideas.recipes.entries()) {
    const draft: DraftIngredient[] = [];
    let ok = true;
    for (const ing of idea.ingredients) {
      const hit = matchFood(ing.name);
      const inv = inventory.find((i) => (hit && i.foodId === hit.food.id) || i.name.toLowerCase() === ing.name.toLowerCase());
      let per100g = inv?.per100g ?? (hit ? hit.food.per100g : undefined);
      let source = inv?.per100g ? "Live lookup" : hit ? `USDA: ${hit.food.usda}` : "";
      if (!per100g) {
        const live = await lookupNutrition(ing.name, { fdcKey: deps.fdcKey, fetch: deps.fetch });
        if (!live) {
          ok = false; // no real nutrition data: do not show a recipe we cannot count
          break;
        }
        per100g = live.per100g;
        source = live.source;
      }
      const available = inv?.grams ?? null;
      draft.push({
        foodId: hit?.food.id ?? (null as unknown as string),
        name: hit?.food.name ?? ing.name,
        per100g,
        source,
        fromInventory: ing.source === "inventory",
        staple: ing.source === "staple",
        extra: ing.source === "extra",
        available,
        grams: available != null ? Math.min(ing.grams, available) : ing.grams,
        min: ing.adjustable ? Math.round(ing.grams * 0.4) : undefined,
        max: ing.adjustable ? Math.min(Math.round(ing.grams * 2.5), available ?? Infinity) : undefined,
        step: per100g.fat > 80 ? 1 : 5,
      });
    }
    if (!ok) continue;
    fromModel.push(finishRecipe({ id: `llm-${ri}-${idea.title.toLowerCase().replace(/[^a-z]+/g, "-")}`, title: idea.title, summary: idea.summary, minutes: idea.minutes, steps: idea.steps.map((s) => ({ text: s.text, minutes: s.minutes ?? undefined })), origin: "llm" }, draft, req));
  }
  const titles = new Set(fromModel.map((r) => r.title.toLowerCase()));
  return { status: 200, body: { recipes: rank([...fromModel, ...local.filter((r) => !titles.has(r.title.toLowerCase()))]).slice(0, 12), via: "llm+local" } };
}

function modelFailure(e: unknown, keep: string): Result {
  if (e instanceof LlmInvalidError) return fail(502, "llm_invalid", "The reader returned something unusable twice.", `${keep} Retry once more, or type the items.`.trim());
  if (e instanceof LocalAiError) return fail(503, "llm_unavailable", e.message, e.fix);
  const status = (e as { status?: number }).status;
  if (status === 401 || status === 403) return fail(503, "not_configured", "The server's AI key was refused.", "Whoever runs this server needs to check ANTHROPIC_API_KEY.");
  if (status === 429 || status === 529) return fail(503, "llm_unavailable", "The photo reader is busy.", `${keep} Wait a minute, then retry.`.trim());
  return fail(502, "upstream", "Could not reach the photo reader.", `${keep} Check your connection and retry.`.trim());
}
