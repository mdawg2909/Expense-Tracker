import { z } from "zod";

/* ---------- Requests the client sends to /api/pantry ---------- */

const macros = z.object({ kcal: z.number().min(0).max(20000), protein: z.number().min(0).max(1500), carbs: z.number().min(0).max(2500), fat: z.number().min(0).max(1000) });

export const ScanRequest = z.object({
  action: z.literal("scan"),
  image: z.object({ data: z.string().min(100).max(6_000_000), mediaType: z.enum(["image/jpeg", "image/png", "image/webp"]) }).optional(),
  text: z.string().min(1).max(8000).optional(),
}).refine((r) => r.image || r.text, { message: "Send a photo or some text." });

export const RecipesRequest = z.object({
  action: z.literal("recipes"),
  inventory: z.array(z.object({ foodId: z.string().nullable(), name: z.string().max(120), grams: z.number().nullable(), per100g: macros.optional() })).max(200),
  staples: z.array(z.string().max(60)).max(60),
  target: macros,
  tolerance: z.number().min(1).max(50),
  allowExtras: z.boolean(),
});

export const StatusRequest = z.object({ action: z.literal("status") });

export const PantryRequest = z.union([ScanRequest, RecipesRequest, StatusRequest]);

/* ---------- What the vision model must return ---------- */

export const ScanOutput = z.object({
  image_quality: z.object({
    usable: z.boolean(),
    problem: z.enum(["none", "blurry", "too_dark", "glare", "cropped", "too_far", "not_food", "other"]),
    advice: z.string().max(200),
  }),
  kind: z.enum(["receipt", "pantry", "ingredients", "list", "other"]),
  items: z.array(
    z.object({
      raw_text: z.string().max(200),
      name: z.string().max(80),
      is_food: z.boolean(),
      quantity: z.number().nullable(),
      unit: z.enum(["g", "ml", "each"]).nullable(),
      confidence: z.enum(["high", "medium", "low"]),
      note: z.string().max(160),
    }),
  ).max(120),
});
export type ScanOutput = z.infer<typeof ScanOutput>;

export const ScanOutputJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["image_quality", "kind", "items"],
  properties: {
    image_quality: {
      type: "object",
      additionalProperties: false,
      required: ["usable", "problem", "advice"],
      properties: {
        usable: { type: "boolean" },
        problem: { type: "string", enum: ["none", "blurry", "too_dark", "glare", "cropped", "too_far", "not_food", "other"] },
        advice: { type: "string" },
      },
    },
    kind: { type: "string", enum: ["receipt", "pantry", "ingredients", "list", "other"] },
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["raw_text", "name", "is_food", "quantity", "unit", "confidence", "note"],
        properties: {
          raw_text: { type: "string" },
          name: { type: "string" },
          is_food: { type: "boolean" },
          quantity: { type: ["number", "null"] },
          unit: { type: ["string", "null"], enum: ["g", "ml", "each", null] },
          confidence: { type: "string", enum: ["high", "medium", "low"] },
          note: { type: "string" },
        },
      },
    },
  },
} as const;

/* ---------- What the recipe model must return ---------- */

export const RecipeIdeas = z.object({
  recipes: z.array(
    z.object({
      title: z.string().min(3).max(80),
      summary: z.string().max(160),
      minutes: z.number().int().min(1).max(240),
      ingredients: z.array(
        z.object({
          name: z.string().min(2).max(80),
          grams: z.number().min(0.5).max(1500),
          source: z.enum(["inventory", "staple", "extra"]),
          adjustable: z.boolean(),
        }),
      ).min(2).max(16),
      steps: z.array(z.object({ text: z.string().min(3).max(300), minutes: z.number().int().min(1).max(240).nullable() })).min(1).max(12),
    }),
  ).min(1).max(6),
});
export type RecipeIdeas = z.infer<typeof RecipeIdeas>;

export const RecipeIdeasJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["recipes"],
  properties: {
    recipes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "summary", "minutes", "ingredients", "steps"],
        properties: {
          title: { type: "string" },
          summary: { type: "string" },
          minutes: { type: "integer" },
          ingredients: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["name", "grams", "source", "adjustable"],
              properties: {
                name: { type: "string" },
                grams: { type: "number" },
                source: { type: "string", enum: ["inventory", "staple", "extra"] },
                adjustable: { type: "boolean" },
              },
            },
          },
          steps: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["text", "minutes"],
              properties: { text: { type: "string" }, minutes: { type: ["integer", "null"] } },
            },
          },
        },
      },
    },
  },
} as const;

/** Errors the endpoint returns: always a code, what happened, and how to fix it. */
export interface ApiError {
  error: { code: "bad_request" | "image_unusable" | "llm_unavailable" | "llm_invalid" | "upstream" | "not_configured"; message: string; fix: string };
}
