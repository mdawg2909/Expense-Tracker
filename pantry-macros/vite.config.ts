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
        const { modelFromEnv } = await server.ssrLoadModule("/server/models.ts");
        const result = await handle(body, { model: modelFromEnv(env), fdcKey: env.FDC_API_KEY });
        res.statusCode = result.status;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(result.body));
      });
    },
  };
}

/**
 * `--mode artifact` builds a copy to publish as a Claude artifact: relative
 * paths, and fonts and the text reader from the CDNs that page may load,
 * so the copy holds only files built from this code.
 */
export default defineConfig(({ mode }) => ({
  plugins: [preact(), devApi()],
  server: { host: true },
  ...(mode === "artifact" && {
    base: "./",
    publicDir: false,
    build: { outDir: "dist-artifact" },
    resolve: { alias: [{ find: /^@fontsource\/.*\.css$/, replacement: "/src/styles/no-fonts.css" }] },
  }),
}));
