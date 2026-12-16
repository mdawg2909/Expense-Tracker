import { claudeModel, type JsonModel } from "./llm";
import { localModel } from "./local";

type Env = Record<string, string | undefined>;

/**
 * Picks the AI from the environment. Default: the free AI on this computer
 * (Ollama at its usual address). AI_PROVIDER=anthropic switches to Claude.
 */
export function modelFromEnv(env: Env): JsonModel | null {
  const provider = (env.AI_PROVIDER || "local").toLowerCase();
  if (provider === "none") return null;
  if (provider === "anthropic") return env.ANTHROPIC_API_KEY ? claudeModel({ apiKey: env.ANTHROPIC_API_KEY, model: env.ANTHROPIC_MODEL || undefined }) : null;
  return localModel({
    baseUrl: env.LOCAL_AI_URL || "http://localhost:11434/v1",
    model: env.LOCAL_AI_MODEL || "qwen2.5vl:7b",
    apiKey: env.LOCAL_AI_KEY || undefined,
  });
}
