import { describe, expect, it } from "vitest";
import { choose, findLocalAi } from "../server/detect";

type Routes = Record<string, unknown>;
const fakeFetch = (routes: Routes) =>
  (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    let key = url;
    if (url.endsWith("/api/show")) key = `${url}#${JSON.parse(String(init?.body)).model}`;
    if (!(key in routes)) throw new TypeError("fetch failed");
    return new Response(JSON.stringify(routes[key]), { status: 200 });
  }) as typeof fetch;

describe("finding AI on this computer", () => {
  it("finds an unlisted app on any open port, such as Bionic, and sees Gemma 3 can read photos", async () => {
    const found = await findLocalAi(
      fakeFetch({ "http://127.0.0.1:7703/api/v1/models": { data: [{ id: "gemma-3-4b-it" }] } }),
      async () => [{ port: 7703, process: "Bionic" }],
    );
    expect(found).toEqual([{ app: "Bionic (port 7703)", baseUrl: "http://127.0.0.1:7703/api/v1", models: [{ id: "gemma-3-4b-it", vision: true }] }]);
    expect(choose(found)?.model.id).toBe("gemma-3-4b-it");
  });

  it("asks Ollama what each model can do and prefers one that reads photos", async () => {
    const found = await findLocalAi(
      fakeFetch({
        "http://127.0.0.1:11434/v1/models": { data: [{ id: "llama3.2:3b" }, { id: "gemma3:4b" }] },
        "http://127.0.0.1:11434/api/show#llama3.2:3b": { capabilities: ["completion"] },
        "http://127.0.0.1:11434/api/show#gemma3:4b": { capabilities: ["completion", "vision"] },
        "http://127.0.0.1:1234/v1/models": { data: [{ id: "phi-4-mini-instruct" }] },
      }),
      async () => [{ port: 11434, process: "ollama" }],
    );
    expect(found.map((e) => e.app)).toEqual(["Ollama", "LM Studio"]); // the open Ollama port is not probed twice
    expect(choose(found)?.model.id).toBe("gemma3:4b");
  });

  it("finds nothing when nothing answers", async () => {
    expect(await findLocalAi(fakeFetch({}), async () => [{ port: 3000, process: "node" }])).toEqual([]);
    expect(choose([])).toBeNull();
  });
});
