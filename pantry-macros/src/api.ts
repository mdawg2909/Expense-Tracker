import type { InventoryItem, Recipe } from "../shared/types";
import type { Macros } from "../shared/foods";

export class ApiFailure extends Error {
  constructor(public code: string, message: string, public fix: string) {
    super(message);
  }
}

async function post<T>(body: unknown, timeoutMs = 60_000): Promise<T> {
  let res: Response;
  try {
    res = await fetch("/api/pantry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    const timeout = (e as Error).name === "TimeoutError";
    throw new ApiFailure(
      timeout ? "timeout" : "offline",
      timeout ? "The server took too long to answer." : "Could not reach the server.",
      timeout ? "Nothing is lost. Tap retry; a smaller or closer photo reads faster." : "Nothing is lost. Check your signal and tap retry.",
    );
  }
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) {
    const err = json?.error;
    if (res.status === 413) throw new ApiFailure("too_large", "That photo is too large to send.", "Crop it or take it a little further away, then retry.");
    throw new ApiFailure(err?.code ?? "upstream", err?.message ?? `The server answered ${res.status}.`, err?.fix ?? "Nothing is lost. Tap retry in a minute.");
  }
  return json as T;
}

export interface ScanResponse {
  items: InventoryItem[];
  dropped: { line: string; why: string }[];
  kind: string;
  via: string;
}

export const scanPhoto = (data: string) => post<ScanResponse>({ action: "scan", image: { data, mediaType: "image/jpeg" } }, 180_000);
export const serverStatus = () => post<{ ai: boolean }>({ action: "status" }, 8_000);
export const scanText = (text: string) => post<ScanResponse>({ action: "scan", text }, 20_000);

export const moreRecipes = (args: {
  inventory: InventoryItem[];
  staples: string[];
  target: Macros;
  tolerance: number;
  allowExtras: boolean;
}) =>
  post<{ recipes: Recipe[]; via: string; warning?: string }>(
    {
    action: "recipes",
    inventory: args.inventory.map((i) => ({ foodId: i.foodId, name: i.name, grams: i.grams, ...(i.per100g ? { per100g: i.per100g } : {}) })),
    staples: args.staples,
    target: args.target,
    tolerance: args.tolerance,
    allowExtras: args.allowExtras,
    },
    180_000,
  );
