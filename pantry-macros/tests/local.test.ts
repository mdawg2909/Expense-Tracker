import { describe, expect, it, vi } from "vitest";
import { handle } from "../server/handler";
import { localModel } from "../server/local";
import { modelFromEnv } from "../server/models";

const image = { data: "x".repeat(200), mediaType: "image/jpeg" as const };
const scan = {
  image_quality: { usable: true, problem: "none", advice: "" },
  kind: "pantry",
  items: [{ raw_text: "", name: "broccoli", is_food: true, quantity: 1, unit: "each", confidence: "high", note: "" }],
};
const reply = (content: string) => new Response(JSON.stringify({ choices: [{ message: { content }, finish_reason: "stop" }] }), { status: 200 });
const offline = (async () => new Response("", { status: 503 })) as typeof fetch;

describe("AI on your own computer (OpenAI-compatible: Ollama, LM Studio)", () => {
  it("sends the photo as a data URL with the JSON schema, and accepts fenced JSON", async () => {
    const f = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => reply("```json\n" + JSON.stringify(scan) + "\n```"));
    const model = localModel({ baseUrl: "http://localhost:11434/v1/", model: "qwen2.5vl:7b", fetch: f as never });
    const res = await handle({ action: "scan", image }, { model, fetch: offline });
    expect(res.status).toBe(200);
    expect(f.mock.calls[0][0]).toBe("http://localhost:11434/v1/chat/completions");
    const sent = JSON.parse(f.mock.calls[0][1]!.body as string);
    expect(sent.model).toBe("qwen2.5vl:7b");
    expect(sent.response_format.type).toBe("json_schema");
    expect(sent.messages[1].content[0].image_url.url).toMatch(/^data:image\/jpeg;base64,x+$/);
  });

  it("retries once with the errors, then gives up", async () => {
    const f = vi.fn(async () => reply("{}"));
    const res = await handle({ action: "scan", image }, { model: localModel({ baseUrl: "http://x/v1", model: "m", fetch: f as never }), fetch: offline });
    expect(f).toHaveBeenCalledTimes(2);
    expect(JSON.parse((f.mock.calls[1] as unknown as [string, RequestInit])[1].body as string).messages.at(-1).content).toMatch(/did not pass validation/);
    expect(res.body).toMatchObject({ error: { code: "llm_invalid" } });
  });

  it("says to start Ollama when nothing is listening", async () => {
    const f = vi.fn(async () => { throw new TypeError("fetch failed"); });
    const res = await handle({ action: "scan", image }, { model: localModel({ baseUrl: "http://localhost:11434/v1", model: "m", fetch: f as never }) });
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ error: { message: "Could not reach the AI on your computer.", fix: expect.stringMatching(/turn on its server/) } });
  });

  it("says which model to pull when it is missing", async () => {
    const f = vi.fn(async () => new Response('{"error":"model \\"qwen2.5vl:7b\\" not found, try pulling it first"}', { status: 404 }));
    const res = await handle({ action: "scan", image }, { model: localModel({ baseUrl: "http://x/v1", model: "qwen2.5vl:7b", fetch: f as never }) });
    expect(res.body).toMatchObject({ error: { fix: "On the computer, run: ollama pull qwen2.5vl:7b" } });
  });

  it("defaults to no AI; local or Anthropic only when asked", () => {
    expect(modelFromEnv({})).toBeNull(); // free by default: no AI
    expect(modelFromEnv({ AI_PROVIDER: "local" })).not.toBeNull();
    expect(modelFromEnv({ AI_PROVIDER: "anthropic" })).toBeNull(); // no key, no Claude
    expect(modelFromEnv({ AI_PROVIDER: "none" })).toBeNull();
  });
});
