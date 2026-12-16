// Bundles the serverless endpoint into one ESM file Vercel's plain Node can load.
import { build } from "esbuild";
await build({
  entryPoints: [new URL("../server/endpoint.ts", import.meta.url).pathname],
  outfile: new URL("../api/_pantry.mjs", import.meta.url).pathname,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  logLevel: "warning",
});
