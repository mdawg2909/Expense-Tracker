import { defineConfig, loadEnv, type Plugin } from "vite";
import preact from "@preact/preset-vite";

/** Serves /api/pantry from the same handler Vercel runs, so `npm run dev` is the whole app. */
function devApi(): Plugin {
  return {
    name: "pantry-dev-api",
    configureServer(server) {
      const env = loadEnv("development", process.cwd(), "");
      server.middlewares.use("/api/pantry", async (req, res) => {
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c as Buffer);
        let body: unknown = null;
        try {
          body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "null");
        } catch {
          /* handled as a bad request */
        }
        const { handle } = await server.ssrLoadModule("/server/handler.ts");
        const { claudeModel } = await server.ssrLoadModule("/server/llm.ts");
        const key = env.ANTHROPIC_API_KEY;
        const result = await handle(body, { model: key ? claudeModel({ apiKey: key, model: env.ANTHROPIC_MODEL || undefined }) : null, fdcKey: env.FDC_API_KEY });
        res.statusCode = result.status;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(result.body));
      });
    },
  };
}

export default defineConfig({
  plugins: [preact(), devApi()],
  server: { host: true },
});
