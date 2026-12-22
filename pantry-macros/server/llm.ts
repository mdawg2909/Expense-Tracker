import Anthropic from "@anthropic-ai/sdk";
import type { z } from "zod";

export type Content = Anthropic.Beta.BetaContentBlockParam[];

/** The one thing the handler needs from a model: JSON that matches a schema. */
export interface JsonModel {
  json<T>(args: { system: string; content: Content; schema: Record<string, unknown>; validate: z.ZodType<T>; check?: (v: T) => string[] }): Promise<T>;
}

export class LlmInvalidError extends Error {
  constructor(public issues: string[]) {
    super(`Model output failed validation: ${issues.slice(0, 5).join("; ")}`);
  }
}

/**
 * Claude behind strict JSON. Structured outputs constrain the shape; zod and
 * an optional semantic `check` validate it; one retry feeds the errors back.
 */
type Client = Pick<Anthropic, "beta">;

export function claudeModel(opts: { apiKey?: string; model?: string; client?: Client } = {}): JsonModel {
  const client: Client = opts.client ?? new Anthropic({ apiKey: opts.apiKey, maxRetries: 1, timeout: 55_000 });
  const model = opts.model ?? "claude-opus-5-5";

  return {
    async json({ system, content, schema, validate, check }) {
      const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content }];
      for (let attempt = 0; attempt < 2; attempt++) {
        const response = await client.beta.messages.create({
          model,
          max_tokens: 16000,
          system,
          messages,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          output_config: { effort: "low", format: { type: "json_schema", schema } },
        });
        if (response.stop_reason === "refusal") throw new LlmInvalidError(["the model declined this request"]);
        const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
        const issues: string[] = [];
        let parsed: unknown;
        try {
          parsed = JSON.parse(text);
        } catch {
          issues.push(response.stop_reason === "max_tokens" ? "output was cut off" : "output was not JSON");
        }
        if (!issues.length) {
          const result = validate.safeParse(parsed);
          if (result.success) {
            const semantic = check?.(result.data) ?? [];
            if (!semantic.length) return result.data;
            issues.push(...semantic);
          } else {
            issues.push(...result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
          }
        }
        if (attempt === 1) throw new LlmInvalidError(issues);
        messages.push({ role: "assistant", content: response.content as Anthropic.Beta.BetaContentBlockParam[] });
        messages.push({ role: "user", content: `That output did not pass validation:\n- ${issues.slice(0, 12).join("\n- ")}\nReturn the full corrected JSON.` });
      }
      throw new LlmInvalidError(["no output"]);
    },
  };
}
