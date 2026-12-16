/**
 * Runs the whole app on your computer: the built site plus /api/pantry, using
 * the AI on this machine. Your phone opens it over Wi-Fi.
 *   npm start
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { handle } from "./handler";
import { modelFromEnv } from "./models";
import { choose, findLocalAi } from "./detect";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = join(root, "dist");
const env: Record<string, string | undefined> = { ...loadDotenv(join(root, ".env")), ...process.env };
const port = Number(env.PORT || 5173);
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".woff": "font/woff", ".json": "application/json" };

if (!existsSync(join(dist, "index.html"))) {
  console.error("No build found. Run: npm run build");
  process.exit(1);
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  if (url.pathname === "/api/pantry") {
    if (req.method !== "POST") return void res.writeHead(405).end();
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    let body: unknown = null;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      /* handled as a bad request */
    }
    const result = await handle(body, { model: modelFromEnv(env), fdcKey: env.FDC_API_KEY });
    res.writeHead(result.status, { "Content-Type": "application/json", "Cache-Control": "no-store" }).end(JSON.stringify(result.body));
    return;
  }
  const path = normalize(join(dist, decodeURIComponent(url.pathname)));
  const file = path.startsWith(dist) && existsSync(path) && extname(path) ? path : join(dist, "index.html");
  res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream", "Cache-Control": file.includes("/assets/") ? "public, max-age=31536000, immutable" : "no-cache" });
  res.end(await readFile(file));
}).listen(port, "0.0.0.0", () => {
  const lan = Object.values(networkInterfaces()).flat().find((n) => n && n.family === "IPv4" && !n.internal)?.address;
  console.log(`Pantry Macros is running.\n  On this computer: http://localhost:${port}\n  On your phone (same Wi-Fi): http://${lan ?? "<this computer's IP>"}:${port}`);
  if ((env.AI_PROVIDER || "local") !== "local") return console.log(`  AI: ${env.AI_PROVIDER}`);
  void findLocalAi().then((found) => {
    const pick = choose(found);
    console.log(pick ? `  AI: ${pick.model.id} from ${pick.endpoint.app}${pick.model.vision === true ? "" : " (may not read photos)"}` : "  AI: none running yet. Open your AI app; the app looks again on the next photo.");
  });
});

function loadDotenv(file: string): Record<string, string> {
  if (!existsSync(file)) return {};
  return Object.fromEntries(
    readFileSync(file, "utf8")
      .split(/\r?\n/)
      .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/))
      .filter((m): m is RegExpMatchArray => !!m && m[2] !== "")
      .map((m) => [m[1], m[2].replace(/^["']|["']$/g, "")]),
  );
}
