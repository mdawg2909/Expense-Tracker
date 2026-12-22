import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

// Vercel runs api/pantry.ts under plain Node ESM, where extensionless imports and
// JSON imports fail. The endpoint must load and answer there, not only under Vite.
describe("the serverless endpoint under plain Node", () => {
  it("bundles into one file that loads and answers without a bundler", () => {
    execFileSync("node", ["scripts/bundle-api.mjs"], { stdio: "pipe" });
    const script = `
      const { default: pantry } = await import("./api/_pantry.mjs");
      const out = [];
      const res = { setHeader() {}, status(code) { return { json(body) { out.push([code, body]); } }; } };
      await pantry({ method: "GET", body: null }, res);
      await pantry({ method: "POST", body: { action: "status" } }, res);
      console.log(JSON.stringify(out.map(([c]) => c)));
    `;
    const got = execFileSync("node", ["--input-type=module", "-e", script], { env: { PATH: process.env.PATH }, encoding: "utf8" });
    const codes = JSON.parse(got.trim().split("\n").pop()!);
    expect(codes[0]).toBe(405);
    expect(codes[1]).toBe(200);
  });
});
