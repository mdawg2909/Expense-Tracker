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
import { DinnerPicker } from "./Picker";

const DAY = 86_400_000;
const MOST = 7; // dinners in a week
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
  const [choosing, setChoosing] = useState<{ day: string } | "add" | null>(null);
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
  const old = choosing && choosing !== "add" ? ahead.find((m) => m.day === choosing.day) : undefined;
  const last = ahead[ahead.length - 1];
  /** Put a dish in the open place, or have one chosen when none is given. */
  const place = (dish: Recipe | null) => {
    const slots: { day: string; recipe: Recipe | null }[] = old ? ahead.map((m) => (m === old ? { ...m, recipe: dish } : m)) : [...ahead, { day: dayKey(Date.parse(`${last.day}T12:00`) + DAY), recipe: dish }];
    undoable(old ? `Swapped ${old.recipe.title}` : "Added a dinner", () => {
      const r = solve(p.servings, slots.length, slots.map((m) => m.recipe), [...(old ? [old.recipe.id] : []), ...recent()]);
      setPlan({ ...p, meals: slots.flatMap((m, i) => (r.meals[i] ? [{ ...m, recipe: r.meals[i] }] : [])), buy: r.buy });
    });
    setChoosing(null);
  };
  const remove = (m: PlannedMeal) => {
    undoable(`Removed ${m.recipe.title}`, () => {
      const rest = ahead.filter((x) => x !== m);
      setPlan(rest.length ? { ...p, meals: rest, buy: solve(p.servings, rest.length, rest.map((x) => x.recipe), []).buy } : null);
    });
    setChoosing(null);
  };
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
            <button class="icon-btn" aria-label={`Swap ${m.recipe.title}`} onClick={() => setChoosing({ day: m.day })}>
              <Icon.swap />
            </button>
          </li>
        ))}
      </ul>
      {ahead.length < MOST && (
        <button class="btn btn--quiet btn--small" onClick={() => setChoosing("add")}>
          <Icon.plus /> Add a dinner
        </button>
      )}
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
      <Sheet
        open={choosing === "add" || !!old}
        title={old ? `Instead of ${old.recipe.title}` : "Add a dinner"}
        onClose={() => setChoosing(null)}
        tall
        actions={
          <>
            {old && (
              <button class="btn btn--quiet" onClick={() => remove(old)}>
                Remove it
              </button>
            )}
            <button class="btn btn--quiet btn--grow" onClick={() => place(null)}>
              Choose for me
            </button>
          </>
        }
      >
        <DinnerPicker not={ahead.map((m) => m.recipe.id)} onPick={place} />
      </Sheet>
    </section>
  );
}

export function PlanSheet(props: { open: boolean; onClose: () => void }) {
  const s = useStore();
  const [days, setDays] = useState(4);
  const [people, setPeople] = useState(s.people);
  const [lunches, setLunches] = useState(false);
  const [picked, setPicked] = useState<Recipe[] | null>(null); // null until you choose to pick
  useEffect(() => {
    setPeople(s.people);
    setPicked(null);
  }, [props.open, s.people]);

  /** Your picks first, in the order you ticked them, then dishes that share their shop up to `total`. */
  function plan(total: number) {
    const servings = people * (lunches ? 2 : 1);
    const r = solve(servings, total, picked ?? [], recent());
    // after nine in the evening, start tomorrow
    const from = Date.now() + (new Date().getHours() >= 21 ? DAY : 0);
    setPlan({ servings, meals: r.meals.map((recipe, i) => ({ day: dayKey(from + i * DAY), recipe })), buy: r.buy, listed: null });
    haptic();
    props.onClose();
  }
  const dinners = (n: number) => `${n} ${n === 1 ? "dinner" : "dinners"}`;

  if (picked) {
    const more = days - picked.length;
    const toggle = (r: Recipe) => setPicked(picked.some((x) => x.id === r.id) ? picked.filter((x) => x.id !== r.id) : [...picked, r]);
    return (
      <Sheet
        open={props.open}
        title="Pick your dinners"
        onClose={props.onClose}
        tall
        actions={
          <>
            {picked.length > 0 && more > 0 && (
              <button class="btn btn--quiet" onClick={() => plan(days)}>
                Add {more} for me
              </button>
            )}
            <button class="btn btn--primary btn--grow" disabled={picked.length === 0} onClick={() => plan(picked.length)}>
              {!picked.length ? "Tick a dinner" : more > 0 ? `Plan just ${picked.length}` : `Plan ${dinners(picked.length)}`}
            </button>
          </>
        }
      >
        <p class="sheet__lead" role="status">
          {picked.length} of {Math.max(days, picked.length)} picked. {more > 0 ? "Stop when you like, or have the rest added." : picked.length >= MOST ? "That is a full week." : ""}
        </p>
        {picked.length > 0 && (
          <ul class="picked" role="list" aria-label="Picked">
            {picked.map((r) => (
              <li key={r.id}>
                <button class="chip chip--remove" aria-label={`Take off ${r.title}`} onClick={() => toggle(r)}>
                  {r.title} <Icon.close />
                </button>
              </li>
            ))}
          </ul>
        )}
        <DinnerPicker picked={picked} full={picked.length >= MOST} onPick={toggle} />
      </Sheet>
    );
  }
  return (
    <Sheet
      open={props.open}
      title="Plan the week"
      onClose={props.onClose}
      actions={
        <>
          <button class="btn btn--quiet" onClick={() => plan(days)}>
            Choose for me
          </button>
          <button class="btn btn--primary btn--grow" onClick={() => setPicked([])}>
            Pick dinners
          </button>
        </>
      }
    >
      <p class="sheet__lead">Pick the dinners you want. Pick only a few, and the rest can be filled in to share their shop.</p>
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
