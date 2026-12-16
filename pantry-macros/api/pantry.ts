// Vercel's entry for POST /api/pantry. The endpoint lives in server/endpoint.ts;
// `npm run build` bundles it, with the nutrition table, into api/_pantry.mjs,
// because Vercel runs this under plain Node, which cannot load the source as is.
export { default } from "./_pantry.mjs";
