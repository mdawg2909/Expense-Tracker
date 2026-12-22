import { describe, expect, it } from "vitest";
import { justScanned } from "../shared/scans";

const now = Date.parse("2026-12-22T18:00");
const scan = (batch: string, added: number, minutesAgo = 1) => ({ batch, added, at: now - minutesAgo * 60_000 });

describe("what the last scan put in the pantry", () => {
  it("adds up every photo of one receipt, and leaves older scans out", () => {
    expect(justScanned([scan("b", 7), scan("b", 11), scan("a", 30)], now)).toEqual({ batch: "b", added: 18 });
  });
  it("says nothing before the first scan, or when nothing went in", () => {
    expect(justScanned([], now)).toBeNull();
    expect(justScanned([scan("a", 0)], now)).toBeNull();
  });
  it("is old news after an hour", () => {
    expect(justScanned([scan("a", 5, 59)], now)).not.toBeNull();
    expect(justScanned([scan("a", 5, 61)], now)).toBeNull();
  });
  it("ignores scans saved before the app counted this way", () => {
    expect(justScanned([{ at: now }], now)).toBeNull();
  });
});
