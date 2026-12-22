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
    const out = enhance(rgba, w, h, 100);
    expect(out.length).toBe(w * h);
  });
});

describe("sharpness", () => {
  it("is zero on a flat image and high on fine detail", async () => {
    const { sharpness } = await import("../shared/enhance");
    const w = 50, h = 50;
    expect(sharpness(new Uint8ClampedArray(w * h).fill(120), w, h)).toBe(0);
    const checker = new Uint8ClampedArray(w * h).map((_, i) => (((i % w) + Math.floor(i / w)) % 2 ? 255 : 0));
    expect(sharpness(checker, w, h)).toBeGreaterThan(1000);
  });
  it("drops when the same detail is blurred", async () => {
    const { sharpness, unsharp } = await import("../shared/enhance");
    const w = 60, h = 60;
    const stripes = new Uint8ClampedArray(w * h).map((_, i) => ((i % w) % 6 < 3 ? 30 : 220));
    const soft = unsharp(stripes, w, h, 2, -0.9); // a negative amount blurs
    expect(sharpness(soft, w, h)).toBeLessThan(sharpness(stripes, w, h) / 2);
  });
});
