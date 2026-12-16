import { claudeModel, type JsonModel } from "./llm";
import { LocalAiError, localModel } from "./local";
import { choose, findLocalAi } from "./detect";

type Env = Record<string, string | undefined>;

/**
 * Picks the AI from the environment. Default: whatever AI is already running
 * on this computer, found automatically. Claude is used only when
 * AI_PROVIDER=anthropic and a key are both set.
 */
export function modelFromEnv(env: Env): JsonModel | null {
  const provider = (env.AI_PROVIDER || "local").toLowerCase();
  if (provider === "none") return null;
  if (provider === "anthropic") return env.ANTHROPIC_API_KEY ? claudeModel({ apiKey: env.ANTHROPIC_API_KEY, model: env.ANTHROPIC_MODEL || undefined }) : null;
  const url = env.LOCAL_AI_URL && env.LOCAL_AI_URL !== "auto" ? env.LOCAL_AI_URL : null;
  const model = env.LOCAL_AI_MODEL && env.LOCAL_AI_MODEL !== "auto" ? env.LOCAL_AI_MODEL : null;
  if (url && model) return localModel({ baseUrl: url, model, apiKey: env.LOCAL_AI_KEY || undefined });
  return autoLocalModel({ url, model, apiKey: env.LOCAL_AI_KEY || undefined });
}

let cached: { at: number; model: JsonModel } | null = null;

/** Looks for the local AI on first use, and again a minute after a miss. */
function autoLocalModel(pin: { url: string | null; model: string | null; apiKey?: string }): JsonModel {
  return {
    async json(args) {
      if (!cached || Date.now() - cached.at > 60_000) {
        const found = (await findLocalAi()).filter((e) => !pin.url || e.baseUrl.replace(/\/+$/, "") === pin.url.replace(/\/+$/, "").replace("localhost", "127.0.0.1"));
        const pick = pin.model ? found.find((e) => e.models.some((m) => m.id === pin.model)) : null;
        const chosen = pick ? { endpoint: pick, model: { id: pin.model! } } : choose(found);
        if (!chosen) {
          cached = null;
          throw new LocalAiError(
            found.length ? "The AI on your computer has no model loaded." : "No AI app is running on this computer.",
            found.length ? `Load a model in ${found[0].app}, ideally one that can see images, then retry.` : "Open your AI app (Ollama, LM Studio, Jan, Foundry Local…) and retry. Run npm run find-ai on the computer to see what it finds.",
          );
        }
        cached = { at: Date.now(), model: localModel({ baseUrl: chosen.endpoint.baseUrl, model: chosen.model.id, apiKey: pin.apiKey }) };
      }
      return cached.model.json(args);
    },
  };
}
