/** Everything the app keeps, as one file you can put somewhere safe. */
const APP = "pantry-macros";
/** Not worth carrying to another phone: photos in progress and which form is open. */
const LEAVE = ["photos", "writing"];
const LISTS = ["inventory", "staples", "spices", "saved", "mine", "history", "shopping", "check", "diary", "leftovers", "diets", "dislikes"];

export const makeBackup = (state: object, at: number): string =>
  JSON.stringify({ app: APP, at, data: Object.fromEntries(Object.entries(state).filter(([k]) => !LEAVE.includes(k))) });

/** The saved state, or null when the file is not one of ours or is damaged. */
export function readBackup(text: string): Record<string, unknown> | null {
  try {
    const f = JSON.parse(text);
    const d = f?.app === APP ? f.data : null;
    if (!d || typeof d !== "object" || Array.isArray(d)) return null;
    if (LISTS.some((k) => k in d && !Array.isArray(d[k]))) return null;
    if ("targets" in d && !(typeof d.targets?.values?.kcal === "number")) return null;
    for (const k of LEAVE) delete d[k];
    return d;
  } catch {
    return null;
  }
}
