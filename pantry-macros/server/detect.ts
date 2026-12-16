import { execFile } from "node:child_process";

/**
 * Finds AI already running on this computer. Every common local AI app serves
 * the same OpenAI-compatible API on a known port; this asks each one which
 * models it has and which of them can see images.
 */
export interface LocalModelInfo {
  id: string;
  vision: boolean | null; // null: the app does not say
}
export interface LocalEndpoint {
  app: string;
  baseUrl: string;
  models: LocalModelInfo[];
}

// 127.0.0.1, not localhost: on Windows Node tries IPv6 first and these apps listen on IPv4
const KNOWN: { app: string; baseUrl: string }[] = [
  { app: "Ollama", baseUrl: "http://127.0.0.1:11434/v1" },
  { app: "LM Studio", baseUrl: "http://127.0.0.1:1234/v1" },
  { app: "Jan", baseUrl: "http://127.0.0.1:1337/v1" },
  { app: "GPT4All", baseUrl: "http://127.0.0.1:4891/v1" },
  { app: "KoboldCpp", baseUrl: "http://127.0.0.1:5001/v1" },
  { app: "text-generation-webui", baseUrl: "http://127.0.0.1:5000/v1" },
  { app: "llama.cpp or LocalAI", baseUrl: "http://127.0.0.1:8080/v1" },
  { app: "vLLM", baseUrl: "http://127.0.0.1:8000/v1" },
];

const VISION_NAME = /(vl\b|vl[:\-]|vision|llava|bakllava|gemma-?3|minicpm-?v|moondream|pixtral|qwen2\.5-?vl|qwen3-?vl|granite.*vision|phi-?3\.5-?vision|phi-?4-?multimodal|internvl|smolvlm|mistral-small-3)/i;

export interface ListeningPort {
  port: number;
  process: string | null;
}

/**
 * Checks the known apps first, then every other port open on this computer, so
 * an app nobody listed (Bionic, say) is found too, named by its process.
 */
export async function findLocalAi(
  fetchImpl: typeof fetch = fetch,
  ports: () => Promise<ListeningPort[]> = listeningPorts,
): Promise<LocalEndpoint[]> {
  const candidates: { app: string; baseUrl: string; paths?: string[] }[] = [...KNOWN];
  const foundry = await foundryUrl();
  if (foundry) candidates.unshift({ app: "Foundry Local", baseUrl: foundry });
  const taken = new Set(candidates.map((c) => new URL(c.baseUrl).port));
  for (const p of (await ports().catch(() => [])).slice(0, 300)) {
    if (taken.has(String(p.port))) continue;
    taken.add(String(p.port));
    const root = `http://127.0.0.1:${p.port}`;
    candidates.push({ app: p.process ? `${p.process} (port ${p.port})` : `App on port ${p.port}`, baseUrl: root, paths: ["/v1", "/api/v1", ""] });
  }
  const results = await Promise.all(
    candidates.map(async (c) => {
      for (const path of c.paths ?? [""]) {
        const hit = await probe({ app: c.app, baseUrl: c.baseUrl + path }, fetchImpl);
        if (hit) return hit;
      }
      return null;
    }),
  );
  return results.filter((r): r is LocalEndpoint => !!r);
}

/** Ports listening on this computer (loopback or all interfaces), with the program behind each. */
export async function listeningPorts(): Promise<ListeningPort[]> {
  const local = /^(127\.0\.0\.1|0\.0\.0\.0|\[?::1?\]?|\*|localhost)$/;
  const out = new Map<number, ListeningPort>();
  const add = (addr: string, port: number, proc: string | null) => {
    if (port >= 1024 && local.test(addr) && !out.has(port)) out.set(port, { port, process: proc });
  };
  if (process.platform === "win32") {
    const [net, tasks] = await Promise.all([run("netstat", ["-ano", "-p", "TCP"]), run("tasklist", ["/FO", "CSV", "/NH"])]);
    const names = new Map<string, string>();
    for (const m of tasks.matchAll(/^"([^"]+)","(\d+)"/gm)) names.set(m[2], m[1].replace(/\.exe$/i, ""));
    for (const m of net.matchAll(/TCP\s+(\S+):(\d+)\s+\S+\s+LISTENING\s+(\d+)/g)) add(m[1], +m[2], names.get(m[3]) ?? null);
  } else if (process.platform === "darwin") {
    const lsof = await run("lsof", ["-nP", "-iTCP", "-sTCP:LISTEN"]);
    for (const m of lsof.matchAll(/^(\S+)\s+\d+.*?\s(\S+):(\d+) \(LISTEN\)/gm)) add(m[2], +m[3], m[1].replace(/\\x20/g, " "));
  } else {
    const ss = await run("ss", ["-ltnpH"]);
    for (const m of ss.matchAll(/LISTEN\s+\d+\s+\d+\s+(\S+):(\d+)\s+\S+(?:\s+users:\(\("([^"]+)")?/g)) add(m[1], +m[2], m[3] ?? null);
    if (!out.size) {
      // no ss: the kernel's table (state 0A = listening; 0100007F = 127.0.0.1)
      const { readFile } = await import("node:fs/promises");
      for (const file of ["/proc/net/tcp", "/proc/net/tcp6"]) {
        const table = await readFile(file, "utf8").catch(() => "");
        for (const m of table.matchAll(/^\s*\d+:\s+([0-9A-F]+):([0-9A-F]{4})\s+\S+\s+0A/gm)) {
          const addr = /^0+$/.test(m[1]) ? "0.0.0.0" : m[1] === "0100007F" || /^0{24}01000000$/.test(m[1]) ? "127.0.0.1" : "";
          add(addr, parseInt(m[2], 16), null);
        }
      }
    }
  }
  return [...out.values()];
}

function run(cmd: string, args: string[]): Promise<string> {
  return new Promise((resolve) => execFile(cmd, args, { timeout: 5000, windowsHide: true, maxBuffer: 4 << 20 }, (_e, stdout) => resolve(stdout ?? "")));
}

async function probe(c: { app: string; baseUrl: string }, f: typeof fetch): Promise<LocalEndpoint | null> {
  try {
    const res = await f(`${c.baseUrl}/models`, { signal: AbortSignal.timeout(1500) });
    if (!res.ok) return null;
    const body = (await res.json()) as { data?: { id: string }[] };
    if (!Array.isArray(body.data)) return null;
    const models = await Promise.all(
      body.data.map(async ({ id }) => ({ id, vision: c.app === "Ollama" ? await ollamaVision(c.baseUrl, id, f) : VISION_NAME.test(id) ? true : null })),
    );
    return { ...c, models };
  } catch {
    return null;
  }
}

/** Ollama says exactly what each model can do. */
async function ollamaVision(baseUrl: string, model: string, f: typeof fetch): Promise<boolean | null> {
  try {
    const res = await f(baseUrl.replace(/\/v1$/, "/api/show"), { method: "POST", body: JSON.stringify({ model }), signal: AbortSignal.timeout(1500) });
    const body = (await res.json()) as { capabilities?: string[] };
    if (Array.isArray(body.capabilities)) return body.capabilities.includes("vision");
  } catch {
    /* older Ollama: fall back to the name */
  }
  return VISION_NAME.test(model) ? true : null;
}

/** Microsoft Foundry Local picks its port at start; its CLI says which. */
function foundryUrl(): Promise<string | null> {
  return new Promise((resolve) => {
    execFile("foundry", ["service", "status"], { timeout: 4000, windowsHide: true }, (err, stdout) => {
      const m = !err && stdout.match(/https?:\/\/(?:127\.0\.0\.1|localhost):\d+/);
      resolve(m ? `${m[0].replace("localhost", "127.0.0.1")}/v1` : null);
    });
  });
}

/** The best pick: a model that can see images, from the first app that has one. */
export function choose(found: LocalEndpoint[]): { endpoint: LocalEndpoint; model: LocalModelInfo } | null {
  for (const vision of [true, null]) {
    for (const endpoint of found) {
      const model = endpoint.models.find((m) => m.vision === vision);
      if (model) return { endpoint, model };
    }
  }
  return null;
}
