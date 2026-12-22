/** Picking several things out of a list at once, and putting them back where they were. */
export interface Gone<T> {
  item: T;
  at: number; // where it stood in the whole list
}

export function pickOut<T extends { id: string }>(list: T[], ids: Set<string>): { left: T[]; gone: Gone<T>[] } {
  return { left: list.filter((x) => !ids.has(x.id)), gone: list.map((item, at) => ({ item, at })).filter((g) => ids.has(g.item.id)) };
}

/** Lowest place first, so each one lands where it was. Anything already back is left alone. */
export function putBack<T extends { id: string }>(list: T[], gone: Gone<T>[]): T[] {
  const out = [...list];
  for (const g of gone) if (!out.some((x) => x.id === g.item.id)) out.splice(g.at, 0, g.item);
  return out;
}
