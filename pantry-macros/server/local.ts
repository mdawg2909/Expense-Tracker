import type { Content, JsonModel } from "./llm";
import { LlmInvalidError } from "./llm";

/**
 * An AI running on your own computer: Ollama, LM Studio, llama.cpp server or
 * anything else that speaks the OpenAI-compatible chat API. No key, no cost.
 * Same contract as the Claude model: JSON schema, zod validation, one retry.
 */
export class LocalAiError extends Error {
  constructor(message: string, public fix: string) {
    super(message);
  }
}

type Msg = { role: "system" | "user" | "assistant"; content: string | ({ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } })[] };

export function localModel(opts: { baseUrl: string; model: string; apiKey?: string; timeoutMs?: number; fetch?: typeof fetch }): JsonModel {
  const f = opts.fetch ?? fetch;
  const url = `${opts.baseUrl.replace(/\/+$/, "")}/chat/completions`;

  return {
    async json({ system, content, schema, validate, check }) {
      const messages: Msg[] = [
        { role: "system", content: `${system}\nReply with one JSON object that matches the schema, and nothing else.` },
        { role: "user", content: toOpenAi(content) },
      ];
      for (let attempt = 0; attempt < 2; attempt++) {
        let res: Response;
        try {
          res = await f(url, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...(opts.apiKey ? { Authorization: `Bearer ${opts.apiKey}` } : {}) },
            body: JSON.stringify({
              model: opts.model,
              messages,
              temperature: 0,
              stream: false,
              response_format: { type: "json_schema", json_schema: { name: "output", strict: true, schema } },
            }),
            signal: AbortSignal.timeout(opts.timeoutMs ?? 170_000),
          });
        } catch (e) {
          if ((e as Error).name === "TimeoutError")
            throw new LocalAiError("The AI on your computer took too long.", "Your photo is kept. Try a smaller model, or retry once it has warmed up.");
          throw new LocalAiError("Could not reach the AI on your computer.", `Open your AI app (Bionic, Ollama, LM Studio…) and turn on its server, then retry. The app looks for it at ${opts.baseUrl}.`);
        }
        if (!res.ok) {
          const detail = (await res.text().catch(() => "")).slice(0, 200);
          if (res.status === 404 || /not found|no such model|pull/i.test(detail))
            throw new LocalAiError(`The model "${opts.model}" is not installed.`, `On the computer, run: ollama pull ${opts.model}`);
          if (/image|vision|multimodal/i.test(detail))
            throw new LocalAiError(`The model "${opts.model}" cannot read photos.`, "Your photo is kept. Load a vision model (for example qwen2.5vl:7b), or use Type or paste with Scan Text.");
          throw new LocalAiError(`The AI on your computer answered ${res.status}.`, "Your photo is kept. Check the Ollama or LM Studio window, then retry.");
        }
        const body = (await res.json().catch(() => null)) as { choices?: { message?: { content?: string }; finish_reason?: string }[] } | null;
        const text = body?.choices?.[0]?.message?.content ?? "";
        const issues: string[] = [];
        let parsed: unknown;
        try {
          parsed = JSON.parse(stripFences(text));
        } catch {
          issues.push(body?.choices?.[0]?.finish_reason === "length" ? "output was cut off" : "output was not JSON");
        }
        if (!issues.length) {
          const result = validate.safeParse(parsed);
          if (result.success) {
            const semantic = check?.(result.data) ?? [];
            if (!semantic.length) return result.data;
            issues.push(...semantic);
          } else issues.push(...result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
        }
        if (attempt === 1) throw new LlmInvalidError(issues);
        messages.push({ role: "assistant", content: text });
        messages.push({ role: "user", content: `That output did not pass validation:\n- ${issues.slice(0, 12).join("\n- ")}\nReturn the full corrected JSON.` });
      }
      throw new LlmInvalidError(["no output"]);
    },
  };
}

type Part = Exclude<Msg["content"], string>[number];

function toOpenAi(content: Content): Part[] {
  return content.flatMap((b): Part[] => {
    if (b.type === "text") return [{ type: "text" as const, text: b.text }];
    if (b.type === "image" && b.source.type === "base64") return [{ type: "image_url" as const, image_url: { url: `data:${b.source.media_type};base64,${b.source.data}` } }];
    return [];
  });
}

// small models sometimes wrap JSON in a code fence despite being asked not to
const stripFences = (t: string) => t.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
