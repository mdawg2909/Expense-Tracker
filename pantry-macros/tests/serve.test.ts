import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo, Server } from "node:net";
import { createApp } from "../server/serve";

let server: Server;
let base = "";
beforeAll(async () => {
  const root = mkdtempSync(join(tmpdir(), "pm-serve-"));
  mkdirSync(join(root, "dist"));
  mkdirSync(join(root, "dist-secret"));
  writeFileSync(join(root, "dist", "index.html"), "<p>app</p>");
  writeFileSync(join(root, "dist-secret", "x.json"), '{"secret":1}');
  writeFileSync(join(root, ".env"), "ANTHROPIC_API_KEY=should-never-leave");
  server = createApp({ dist: join(root, "dist"), env: { AI_PROVIDER: "none" } });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

describe("the local server", () => {
  it("survives a malformed address", async () => {
    const r = await fetch(`${base}/%E0%A4%A`);
    expect(r.status).toBe(400);
    expect((await fetch(`${base}/`)).status).toBe(200); // still up
  });
  it("never serves a file outside the build folder", async () => {
    for (const p of ["/../dist-secret/x.json", "/..%2fdist-secret/x.json", "/..%2f.env", "/%2e%2e/.env"]) {
      const body = await (await fetch(base + p)).text();
      expect(body).not.toContain("secret");
      expect(body).not.toContain("should-never-leave");
    }
  });
  it("refuses an upload larger than a photo can be", async () => {
    const r = await fetch(`${base}/api/pantry`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "x".repeat(16 * 1024 * 1024) });
    expect(r.status).toBe(413);
  });
  it("sends headers that stop sniffing and framing", async () => {
    const r = await fetch(`${base}/`);
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
    expect(r.headers.get("x-frame-options")).toBe("DENY");
  });
});
