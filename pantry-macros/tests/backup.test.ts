import { describe, expect, it } from "vitest";
import { makeBackup, readBackup } from "../shared/backup";

describe("backup", () => {
  const s = { inventory: [{ id: "a" }], saved: [], photos: [{ id: "p" }], writing: true, plate: true };
  it("comes back as it went, without photos in progress", () => {
    const back = readBackup(makeBackup(s, 1));
    expect(back).toEqual({ inventory: [{ id: "a" }], saved: [], plate: true });
  });
  it("refuses a file that is not one, instead of wiping the phone", () => {
    for (const bad of ["", "{}", "[1]", "nope", '{"app":"pantry-macros","data":{"inventory":"x"}}', '{"app":"pantry-macros","data":null}']) expect(readBackup(bad)).toBeNull();
  });
});
