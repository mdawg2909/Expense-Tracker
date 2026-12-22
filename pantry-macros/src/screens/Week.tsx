/** The week ahead: a few dinners that share one shop. */
import { useEffect, useMemo, useState } from "preact/hooks";
import { dayKey } from "../../shared/diary";
import { refreshed } from "../../shared/kitchen";
import { fitAgainst, perMealTarget } from "../../shared/macros";
import { verdict } from "../../shared/plate";
import { aheadOf, planMeals } from "../../shared/plan";
import { addLines, removeLines } from "../../shared/shopping";
import type { Recipe } from "../../shared/types";
import { haptic } from "../haptic";
import { contextOf } from "../kitchen";
import { go } from "../nav";
import { getState, update, useStore, type PlannedMeal, type State, type WeekPlan } from "../store";
import { Icon, Sheet, Stack, Stepper, Toggle } from "../ui";
import { offerUndo } from "../undo";

const DAY = 86_400_000;
const dayName = (key: string, now: number) => (key === dayKey(now) ? "Tonight" : key === dayKey(now + DAY) ? "Tomorrow" : new Date(`${key}T12:00`).toLocaleDateString("en-GB", { weekday: "long" }));

/** Planned dinners aim at a usual meal, not at whatever today happens to have left. */
function solve(servings: number, days: number, keep: (Recipe | null)[], not: string[]) {
  const s = getState();
  const { engine } = contextOf(s, Date.now());
  return planMeals({ ...engine, target: perMealTarget(s.targets), servings, days, keep, not });
}

/** Against today's target, which may have changed since the week was planned. */
const offTarget = (r: Recipe, s: State) => {
  const fit = fitAgainst(r.perServing, perMealTarget(s.targets), s.targets.tolerance);
  return fit.within ? "" : `. ${verdict(fit)}`;
};

const recent = () => getState().diary.filter((e) => e.recipeId && Date.now() - e.at < 5 * DAY).map((e) => e.recipeId!);

function setPlan(next: WeekPlan | null) {
  // a changed plan brings the shopping list along: its old lines off, its new ones on
  update((s) => {
    const listed = s.plan?.listed ?? null;
    const base = listed ? removeLines(s.shopping, listed) : s.shopping;
    if (!next) return { plan: null, shopping: base };
    return listed ? { plan: { ...next, listed: next.buy }, shopping: addLines(base, next.buy) } : { plan: next };
  });
}

export function Week(props: { onPlan: () => void; onOpen: (r: Recipe) => void }) {
  const s = useStore();
  const now = Date.now();
  const p = s.plan;
  const ahead = aheadOf(p?.meals ?? [], dayKey(now));
  // until it is on the list, the shop follows the pantry
  const buy = useMemo(() => (!p ? [] : p.listed ?? solve(p.servings, ahead.length, ahead.map((m) => m.recipe), []).buy), [p, s.inventory, s.staples, s.spices]);
  if (!p || !ahead.length)
    return (
      <section class="block" aria-labelledby="week-h">
        <h2 class="list-head" id="week-h">
          <span>This week</span>
        </h2>
        <button class="btn btn--quiet btn--wide" onClick={props.onPlan}>
          Plan the week
        </button>
      </section>
    );

  const undoable = (message: string, change: () => void) => {
    const { plan, shopping } = getState();
    change();
    offerUndo(message, () => update(() => ({ plan, shopping })));
    haptic();
  };
  const swap = (m: PlannedMeal) =>
    undoable(`Swapped ${m.recipe.title}`, () => {
      const r = solve(p.servings, ahead.length, ahead.map((x) => (x === m ? null : x.recipe)), [m.recipe.id, ...recent()]);
      setPlan({ ...p, meals: ahead.map((x, i) => ({ ...x, recipe: r.meals[i] ?? x.recipe })), buy: r.buy });
    });
  const foods = new Set(buy.map((l) => l.foodId + (l.spice ?? ""))).size;

  return (
    <section class="block" aria-labelledby="week-h">
      <h2 class="list-head" id="week-h">
        <span>This week</span>
        <button class="link-btn" onClick={() => undoable("Cleared the plan", () => setPlan(null))}>
          Clear
        </button>
      </h2>
      <ul class="week" role="list">
        {ahead.map((m) => (
          <li key={m.day} class="week__row">
            <button class="week__hit" onClick={() => props.onOpen(refreshed(m.recipe, s.inventory, s.staples, s.spices))}>
              <span class="week__day">{dayName(m.day, now)}{offTarget(m.recipe, s)}</span>
              <span class="week__title">{m.recipe.title}</span>
              <Stack recipe={m.recipe} />
            </button>
            <button class="icon-btn" aria-label={`Swap ${m.recipe.title}`} onClick={() => swap(m)}>
              <Icon.swap />
            </button>
          </li>
        ))}
      </ul>
      {buy.length === 0 ? (
        <p class="note">You already have everything for these.</p>
      ) : p.listed ? (
        <a class="btn btn--quiet btn--wide" href="#shop" onClick={go("shop")}>
          See the shopping list
        </a>
      ) : (
        <button class="btn btn--quiet btn--wide" onClick={() => undoable(`Added ${foods} items to Shopping`, () => update((st) => ({ plan: { ...p, buy, listed: buy }, shopping: addLines(st.shopping, buy) })))}>
          Add the shop, {foods} {foods === 1 ? "item" : "items"}
        </button>
      )}
    </section>
  );
}

export function PlanSheet(props: { open: boolean; onClose: () => void }) {
  const s = useStore();
  const [days, setDays] = useState(4);
  const [people, setPeople] = useState(s.people);
  const [lunches, setLunches] = useState(false);
  useEffect(() => setPeople(s.people), [props.open, s.people]);

  function plan() {
    const servings = people * (lunches ? 2 : 1);
    const r = solve(servings, days, [], recent());
    // after nine in the evening, start tomorrow
    const from = Date.now() + (new Date().getHours() >= 21 ? DAY : 0);
    setPlan({ servings, meals: r.meals.map((recipe, i) => ({ day: dayKey(from + i * DAY), recipe })), buy: r.buy, listed: null });
    haptic();
    props.onClose();
  }
  return (
    <Sheet open={props.open} title="Plan the week" onClose={props.onClose} actions={<button class="btn btn--primary btn--wide" onClick={plan}>Plan {days} dinners</button>}>
      <p class="sheet__lead">Different dinners that hit your target and share ingredients, so the shop stays short.</p>
      <div class="row-field">
        <span>Dinners</span>
        <Stepper label="Dinners" value={days} min={2} max={7} onChange={setDays} />
      </div>
      <div class="row-field">
        <span>People</span>
        <Stepper label="People" value={people} min={1} max={6} onChange={setPeople} />
      </div>
      <Toggle label="Cook double" hint="Leftovers make the next day's lunch" checked={lunches} onChange={setLunches} />
    </Sheet>
  );
}
