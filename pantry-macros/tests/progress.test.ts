import { describe, expect, it } from "vitest";
import { readProgress } from "../shared/progress";

describe("readProgress: Tesseract's own events, nothing invented", () => {
  it("reports reading progress as the fraction Tesseract gives", () => {
    expect(readProgress({ status: "recognizing text", progress: 0.42 })).toEqual({ stage: "reading", fraction: 0.42 });
  });
  it("reports the first-time download of the language file", () => {
    expect(readProgress({ status: "loading language traineddata", progress: 0.3 })).toEqual({ stage: "preparing", fraction: 0.3 });
  });
  it("ignores messages that carry no progress", () => {
    expect(readProgress({ status: "initializing api", progress: 0 })).toBeNull();
    expect(readProgress({ status: "something new", progress: 0.5 })).toBeNull();
  });
  it("clamps a stray value into 0 to 1", () => {
    expect(readProgress({ status: "recognizing text", progress: 1.2 })?.fraction).toBe(1);
  });
});
