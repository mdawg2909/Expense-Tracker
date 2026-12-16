/**
 * Runs the whole app on your computer: the built site plus /api/pantry, using
 * the AI on this machine. Your phone opens it over Wi-Fi.
 *   npm start
 */
import { createServer, type Server } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, readFileSync, statSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { handle } from "./handler";
import { modelFromEnv } from "./models";
import { choose, findLocalAi } from "./detect";

const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".woff": "font/woff", ".json": "application/json", ".wasm": "application/wasm" };
// A phone photo is sent shrunk and base64-encoded: a few MB at most.
const MAX_BODY = 12 * 1024 * 1024;
const SAFE_HEADERS = { "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer" };

/** The app's server: the built site from `dist` and /api/pantry. */
export function createApp(opts: { dist: string; env: Record<string, string | undefined> }): Server {
  const dist = resolve(opts.dist);
  const env = opts.env;
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://x");
      if (url.pathname === "/api/pantry") {
        if (req.method !== "POST") return void res.writeHead(405, SAFE_HEADERS).end();
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const c of req) {
          size += (c as Buffer).length;
          if (size > MAX_BODY) {
            res.writeHead(413, { ...SAFE_HEADERS, "Content-Type": "application/json", Connection: "close" }).end(JSON.stringify({ error: { code: "bad_request", message: "That upload is too big.", fix: "Send one photo at a time." } }));
            req.destroy();
            return;
          }
          chunks.push(c as Buffer);
        }
        let body: unknown = null;
        try {
          body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        } catch {
          /* handled as a bad request */
        }
        const result = await handle(body, { model: modelFromEnv(env), fdcKey: env.FDC_API_KEY });
        res.writeHead(result.status, { ...SAFE_HEADERS, "Content-Type": "application/json", "Cache-Control": "no-store" }).end(JSON.stringify(result.body));
        return;
      }
      let wanted: string;
      try {
        wanted = decodeURIComponent(url.pathname);
      } catch {
        return void res.writeHead(400, SAFE_HEADERS).end();
      }
      const path = resolve(dist, "." + normalize("/" + wanted));
      // only files inside the build folder; anything else gets the app shell
      const inside = path.startsWith(dist + sep) && existsSync(path) && statSync(path).isFile() && extname(path) !== "";
      const file = inside ? path : join(dist, "index.html");
      res.writeHead(200, { ...SAFE_HEADERS, "Content-Type": TYPES[extname(file)] ?? "application/octet-stream", "Cache-Control": file.includes(`${sep}assets${sep}`) ? "public, max-age=31536000, immutable" : "no-cache" });
      res.end(await readFile(file));
    } catch (e) {
      console.error(e);
      if (!res.headersSent) res.writeHead(500, SAFE_HEADERS);
      res.end();
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const dist = join(root, "dist");
  const env: Record<string, string | undefined> = { ...loadDotenv(join(root, ".env")), ...process.env };
  const port = Number(env.PORT || 5173);
  if (!existsSync(join(dist, "index.html"))) {
    console.error("No build found. Run: npm run build");
    process.exit(1);
  }
  createApp({ dist, env }).listen(port, "0.0.0.0", () => {
    const lan = Object.values(networkInterfaces()).flat().find((n) => n && n.family === "IPv4" && !n.internal)?.address;
    console.log(`Pantry Macros is running.\n  On this computer: http://localhost:${port}\n  On your phone (same Wi-Fi): http://${lan ?? "<this computer's IP>"}:${port}`);
    if ((env.AI_PROVIDER || "local") !== "local") return console.log(`  AI: ${env.AI_PROVIDER}`);
    void findLocalAi().then((found) => {
      const pick = choose(found);
      console.log(pick ? `  AI: ${pick.model.id} from ${pick.endpoint.app}${pick.model.vision === true ? "" : " (may not read photos)"}` : "  AI: none running yet. Open your AI app; the app looks again on the next photo.");
    });
  });
}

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
