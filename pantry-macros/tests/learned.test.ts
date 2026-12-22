import { beforeEach, describe, expect, it } from "vitest";
import { lineKey, parseLines } from "../shared/receipt";

const receipt = (line: string) => ["SHOP", line, "MILK 1L    £1.00", "BREAD 800G   £1.20", "TOTAL £3.30"].join("\n");

describe("lineKey", () => {
  it("ignores price, pack size and spacing", () => {
    expect(lineKey("PRVNCL SCE 350G £1.10")).toBe(lineKey("PRVNCL  SCE 350G   £0.99"));
    expect(lineKey("PRVNCL SCE 350G £1.10")).toBe(lineKey("prvncl sce 500g 1.25 A"));
  });
  it("keeps different products apart", () => {
    expect(lineKey("TRKY BRST MNC 500G")).not.toBe(lineKey("TRKY BRST STEAKS 500G"));
  });
});

describe("parseLines with what you taught it", () => {
  it("reads a line you corrected as that food, with its size, and does not ask again", () => {
    const learned = { [lineKey("TRKY BRST MNC 500G £3.00")]: "turkey-mince" };
    const it = parseLines(receipt("TRKY BRST MNC 500G     £3.25"), "receipt", learned).items.find((i) => i.raw?.startsWith("TRKY"));
    expect(it).toMatchObject({ foodId: "turkey-mince", grams: 500, uncertain: false });
  });
  it("drops a line you said is not food", () => {
    const learned = { [lineKey("PRVNCL SCE 350G")]: "not-food" as const };
    const r = parseLines(receipt("PRVNCL SCE 350G     £1.10"), "receipt", learned);
    expect(r.items.some((i) => i.raw?.startsWith("PRVNCL"))).toBe(false);
    expect(r.dropped).toContainEqual({ line: "PRVNCL SCE 350G     £1.10", why: "you said not food" });
  });
});

describe("remember on this device", () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  });
  it("stores a correction under the line's key and reads it back", async () => {
    const { getLearned, remember } = await import("../src/learned");
    remember("TRKY BRST MNC 500G £3.00", "turkey-mince");
    remember("PRVNCL SCE 350G", "not-food");
    expect(getLearned()).toEqual({ [lineKey("TRKY BRST MNC")]: "turkey-mince", [lineKey("PRVNCL SCE")]: "not-food" });
    expect(localStorage.getItem("pantry-macros:learned:v1")).toBeTruthy();
  });
  it("forgets a correction when you undo it", async () => {
    const { forget, getLearned, remember } = await import("../src/learned");
    remember("PRVNCL SCE 350G", "not-food");
    remember("TRKY BRST MNC 500G", "turkey-mince");
    forget("PRVNCL SCE 350G £1.10");
    expect(getLearned()).toEqual({ [lineKey("TRKY BRST MNC")]: "turkey-mince" });
  });
});
