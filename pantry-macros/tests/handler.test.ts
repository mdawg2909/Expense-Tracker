import { describe, expect, it, vi } from "vitest";
import { handle } from "../server/handler";
import { claudeModel, type JsonModel } from "../server/llm";
import { ScanOutput } from "../shared/schemas";

const image = { data: "x".repeat(200), mediaType: "image/jpeg" as const };

const goodScan = {
  image_quality: { usable: true, problem: "none", advice: "" },
  kind: "receipt",
  items: [
    { raw_text: "CHKN BRST FLTS 1KG £6.50", name: "chicken breast", is_food: true, quantity: 1000, unit: "g", confidence: "high", note: "" },
    { raw_text: "FR RNG EGGS LGE 12 £3.10", name: "eggs", is_food: true, quantity: 12, unit: "each", confidence: "high", note: "" },
    { raw_text: "PRVNCL SCE 350G £1.10", name: "provençal sauce", is_food: true, quantity: 350, unit: "g", confidence: "low", note: "Abbreviation unclear" },
    { raw_text: "CARRIER BAG £0.10", name: "carrier bag", is_food: false, quantity: null, unit: null, confidence: "high", note: "" },
  ],
};

/** A fake Anthropic client returning queued texts, recording what it was sent. */
function fakeClient(texts: string[]) {
  const calls: unknown[] = [];
  const create = vi.fn(async (req: unknown) => {
    calls.push(structuredClone(req));
    const text = texts.shift() ?? "";
    return { content: [{ type: "text", text }], stop_reason: "end_turn" };
  });
  return { client: { beta: { messages: { create } } } as never, calls, create };
}

const offline = (async () => new Response("", { status: 503 })) as typeof fetch;

describe("strict JSON with one retry", () => {
  it("accepts valid output first time", async () => {
    const { client, create } = fakeClient([JSON.stringify(goodScan)]);
    const res = await handle({ action: "scan", image }, { model: claudeModel({ client }), fetch: offline });
    expect(res.status).toBe(200);
    expect(create).toHaveBeenCalledTimes(1);
    const body = res.body as { items: { name: string; grams: number; uncertain: boolean }[] };
    expect(body.items.map((i) => [i.name, i.grams, i.uncertain])).toEqual([["Chicken breast", 1000, false], ["Eggs", 600, false], ["Provençal sauce", 350, true]]);
  });

  it("retries once with the validation errors, then succeeds", async () => {
    const { client, calls, create } = fakeClient(['{"items": "nope"}', JSON.stringify(goodScan)]);
    const res = await handle({ action: "scan", image }, { model: claudeModel({ client }), fetch: offline });
    expect(res.status).toBe(200);
    expect(create).toHaveBeenCalledTimes(2);
    const retry = calls[1] as { messages: { role: string; content: unknown }[]; output_config: { format: { type: string } } };
    expect(retry.messages.at(-1)!.role).toBe("user");
    expect(JSON.stringify(retry.messages.at(-1)!.content)).toMatch(/did not pass validation/);
    expect(retry.output_config.format.type).toBe("json_schema");
  });

  it("gives up after the retry with a fix the user can act on", async () => {
    const { client, create } = fakeClient(["not json", "{}"]);
    const res = await handle({ action: "scan", image }, { model: claudeModel({ client }), fetch: offline });
    expect(create).toHaveBeenCalledTimes(2);
    expect(res.status).toBe(502);
    expect(res.body).toMatchObject({ error: { code: "llm_invalid", fix: expect.stringMatching(/photo is kept/) } });
  });

  it("schema rejects extra or missing fields", () => {
    expect(ScanOutput.safeParse({ ...goodScan, items: [{ ...goodScan.items[0], confidence: "certain" }] }).success).toBe(false);
  });
});

describe("photo problems", () => {
  it("a blurry photo returns 422 with how to fix it", async () => {
    const model: JsonModel = { json: async () => ({ image_quality: { usable: false, problem: "blurry", advice: "" }, kind: "receipt", items: [] }) as never };
    const res = await handle({ action: "scan", image }, { model });
    expect(res.status).toBe(422);
    expect(res.body).toMatchObject({ error: { code: "image_unusable", message: "This photo is blurry.", fix: expect.stringMatching(/20 cm/) } });
  });

  it("an API outage says what to do, never a stack trace", async () => {
    const model: JsonModel = { json: async () => { throw Object.assign(new Error("overloaded"), { status: 529 }); } };
    const res = await handle({ action: "scan", image }, { model });
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ error: { code: "llm_unavailable", fix: expect.stringMatching(/Wait a minute/) } });
  });

  it("without a key, photos are refused with the typed-list fallback", async () => {
    const res = await handle({ action: "scan", image }, { model: null });
    expect(res.body).toMatchObject({ error: { code: "not_configured", fix: expect.stringMatching(/Type or paste/) } });
  });

  it("rejects malformed requests", async () => {
    expect((await handle({ action: "scan" }, { model: null })).status).toBe(400);
    expect((await handle({ action: "drop tables" }, { model: null })).status).toBe(400);
  });
});

describe("recipes endpoint", () => {
  const inventory = [
    { foodId: "chicken-breast", name: "Chicken breast", grams: 1000 },
    { foodId: "basmati-rice", name: "Basmati rice", grams: 1000 },
    { foodId: "broccoli", name: "Broccoli", grams: 360 },
  ];
  const req = { action: "recipes", inventory, staples: ["olive-oil", "salt", "spices"], target: { kcal: 800, protein: 66.7, carbs: 73.3, fat: 26.7 }, tolerance: 10, allowExtras: false };

  it("rejects model ideas that use food you do not have, then counts macros itself", async () => {
    const bad = { recipes: [{ title: "Steak frites", summary: "", minutes: 20, ingredients: [{ name: "Ribeye steak", grams: 250, source: "inventory", adjustable: true }, { name: "Basmati rice", grams: 80, source: "inventory", adjustable: true }], steps: [{ text: "Cook it.", minutes: null }] }] };
    const good = { recipes: [{ title: "Chicken rice bowl", summary: "Simple.", minutes: 25, ingredients: [{ name: "Chicken breast", grams: 200, source: "inventory", adjustable: true }, { name: "Basmati rice", grams: 80, source: "inventory", adjustable: true }, { name: "Broccoli", grams: 120, source: "inventory", adjustable: false }, { name: "Olive oil", grams: 10, source: "staple", adjustable: true }], steps: [{ text: "Cook the rice.", minutes: 12 }] }] };
    const { client, calls } = fakeClient([JSON.stringify(bad), JSON.stringify(good)]);
    const res = await handle(req, { model: claudeModel({ client }), fetch: offline });
    expect(JSON.stringify((calls[1] as { messages: unknown[] }).messages.at(-1))).toMatch(/Ribeye steak.*not in the inventory/);
    const body = res.body as { recipes: { title: string; origin: string; fit: { within: boolean }; perServing: { protein: number } }[] };
    const llm = body.recipes.find((r) => r.origin === "llm")!;
    expect(llm.title).toBe("Chicken rice bowl");
    expect(llm.fit.within).toBe(true);
  });

  it("falls back to the local engine when the model is down", async () => {
    const model: JsonModel = { json: async () => { throw Object.assign(new Error("down"), { status: 500 }); } };
    const res = await handle(req, { model });
    const body = res.body as { recipes: unknown[]; via: string; warning: string };
    expect(res.status).toBe(200);
    expect(body.via).toBe("local");
    expect(body.recipes.length).toBeGreaterThan(0);
    expect(body.warning).toBeTruthy();
  });
});

describe("status", () => {
  it("tells the phone whether this server has an AI", async () => {
    expect((await handle({ action: "status" }, { model: null })).body).toEqual({ ai: false });
  });
});
