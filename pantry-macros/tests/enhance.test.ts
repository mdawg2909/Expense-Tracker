import { describe, expect, it } from "vitest";
import { autocontrast, enhance, unsharp } from "../shared/enhance";

describe("photo clean-up before reading", () => {
  it("autocontrast stretches a washed-out range to full black and white", () => {
    const g = new Uint8ClampedArray(1000);
    for (let i = 0; i < g.length; i++) g[i] = 100 + (i % 51); // 100..150
    const out = autocontrast(g, 0.01);
    expect(Math.min(...out)).toBe(0);
    expect(Math.max(...out)).toBe(255);
  });

  it("autocontrast leaves a flat image alone instead of dividing by zero", () => {
    const out = autocontrast(new Uint8ClampedArray(100).fill(128), 0.01);
    expect([...out].every((v) => v === 128)).toBe(true);
  });

  it("unsharp leaves a flat image unchanged", () => {
    const out = unsharp(new Uint8ClampedArray(20 * 20).fill(90), 20, 20, 4, 2.5);
    expect([...out].every((v) => v === 90)).toBe(true);
  });

  it("unsharp steepens a soft edge", () => {
    const w = 40, h = 4;
    const g = new Uint8ClampedArray(w * h);
    // a dark-to-light edge softened over columns 15..25
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g[y * w + x] = Math.max(60, Math.min(200, 60 + (x - 15) * 14));
    const steepest = (a: Uint8ClampedArray) => Math.max(...Array.from({ length: w - 1 }, (_, x) => a[2 * w + x + 1] - a[2 * w + x]));
    const out = unsharp(g, w, h, 4, 2.5);
    expect(steepest(out)).toBeGreaterThan(steepest(g));
    expect(Math.min(...out.subarray(2 * w, 3 * w))).toBeLessThan(60); // dark overshoot at the foot
  });

  it("enhance turns RGBA into one grey channel the same size", () => {
    const w = 8, h = 6;
    const rgba = new Uint8ClampedArray(w * h * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 37) % 256));
    const out = enhance(rgba, w, h);
    expect(out.length).toBe(w * h);
  });
});
