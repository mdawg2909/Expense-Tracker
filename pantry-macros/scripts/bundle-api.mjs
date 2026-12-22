// Bundles the serverless endpoint into one ESM file Vercel's plain Node can load.
import { build } from "esbuild";
import { fileURLToPath } from "node:url";
await build({
  entryPoints: [fileURLToPath(new URL("../server/endpoint.ts", import.meta.url))],
  outfile: fileURLToPath(new URL("../api/_pantry.mjs", import.meta.url)),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  logLevel: "warning",
});
