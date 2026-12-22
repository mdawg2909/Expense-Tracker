/** Removing several things at once, and putting them back where they were. */
import { describe, expect, it } from "vitest";
import { pickOut, putBack } from "../shared/select";

const list = ["a", "b", "c", "d", "e"].map((id) => ({ id }));
const ids = (xs: { id: string }[]) => xs.map((x) => x.id).join("");

describe("picking several out of a list", () => {
  it("takes out just the ones picked", () => {
    const { left, gone } = pickOut(list, new Set(["b", "d", "zzz"]));
    expect(ids(left)).toBe("ace");
    expect(gone.map((g) => g.item.id)).toEqual(["b", "d"]);
  });
  it("puts each back in its own place", () => {
    const { left, gone } = pickOut(list, new Set(["a", "b", "e"]));
    expect(ids(putBack(left, gone))).toBe("abcde");
  });
  it("empties and refills the whole list", () => {
    const { left, gone } = pickOut(list, new Set(["a", "b", "c", "d", "e"]));
    expect(left).toEqual([]);
    expect(ids(putBack(left, gone))).toBe("abcde");
  });
  it("keeps what was added meanwhile, and never doubles", () => {
    const { left, gone } = pickOut(list, new Set(["c"]));
    expect(ids(putBack([...left, { id: "f" }], gone))).toBe("abcdef");
    expect(ids(putBack(list, gone))).toBe("abcde");
  });
});
