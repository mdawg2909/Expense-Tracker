/** What the whole app knows about you right now, worked out once per render. */
import { useMemo } from "preact/hooks";
import { nextMeal } from "../shared/diary";
import { avoided } from "../shared/diet";
import { soonIds } from "../shared/fresh";
import type { EngineInput } from "../shared/recipes";
import { useStore, type State } from "./store";

/** Turns over every ten minutes, so an app left open overnight wakes to a new day. */
const clock = () => Math.floor(Date.now() / 600_000) * 600_000;

/** The same facts for code that runs outside a render. */
export function contextOf(s: State, now: number) {
  const next = nextMeal(s.targets, s.diary, Date.now());
  const engine = { inventory: s.inventory, staples: s.staples, spices: s.spices, target: next.target, tolerance: s.targets.tolerance, avoid: avoided(s.diets, s.dislikes), servings: s.people } satisfies Partial<EngineInput>;
  return { next, engine, soon: soonIds(s.inventory, now) };
}

export function useKitchen() {
  const s = useStore();
  const now = clock();
  return useMemo(() => ({ ...contextOf(s, now), now }), [s.inventory, s.staples, s.spices, s.targets, s.diary, s.diets, s.dislikes, s.people, now]);
}
