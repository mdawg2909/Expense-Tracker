import { useMemo, useState } from "preact/hooks";
import { dayKey, daysBetween, dayTarget, eatBy, eatenOn, eatPortion, type Entry } from "../../shared/diary";
import { FOOD_BY_ID, type Macros } from "../../shared/foods";
import { refreshed } from "../../shared/kitchen";
import { minesFor } from "../../shared/mine";
import { aheadOf, mealAt, offer } from "../../shared/plan";
import { quickMeals } from "../../shared/quick";
import { suggestRecipes } from "../../shared/recipes";
import type { Recipe } from "../../shared/types";
import { haptic } from "../haptic";
import { useKitchen } from "../kitchen";
import { go } from "../nav";
import { getState, update, useStore } from "../store";
import { Icon, Plate, Readout, Stack } from "../ui";
import { offerUndo } from "../undo";
import { SnackSheet } from "./Ate";
import { PlanSheet, Week } from "./Week";
import { PreferencesSheet } from "./Preferences";
import { RecipeSheet } from "./RecipeSheet";
import { TargetsSheet } from "./Targets";

const DAY = 86_400_000;

export function TodayScreen() {
  const s = useStore();
  const { next, engine, soon, now } = useKitchen();
  const [sheet, setSheet] = useState<"targets" | "snack" | "plan" | "prefs" | null>(null);
  const [open, setOpen] = useState<Recipe | null>(null);
  const [turn, setTurn] = useState(0);
  const today = dayKey(now);
  const eaten = eatenOn(s.diary, today);
  const entries = s.diary.filter((e) => dayKey(e.at) === today);
  const empty = s.inventory.length === 0;

  const picks = useMemo(() => {
    const recent = s.diary.filter((e) => e.recipeId && daysBetween(e.at, now) <= 3).map((e) => e.recipeId!);
    const pool = [...minesFor(s.mine, engine).filter((r) => r.extras.length === 0 || empty), ...suggestRecipes({ ...engine, allowExtras: empty, browse: empty })];
    // what the pantry makes with enough protein, then dishes that need a shop
    return offer(pool, suggestRecipes({ ...engine, allowExtras: true, browse: true }), { hour: new Date(now).getHours(), soon, recent, tolerance: engine.tolerance });
  }, [engine, soon, now, s.mine, s.diary, empty]);

  const planned = aheadOf(s.plan?.meals ?? [], today).find((m) => m.day === today)?.recipe;
  const meal = mealAt(new Date(now).getHours());
  const dinnerPlanned = planned && meal !== "breakfast" ? refreshed(planned, s.inventory, s.staples, s.spices) : null;
  const list = dinnerPlanned ? [dinnerPlanned, ...picks.filter((r) => r.id !== dinnerPlanned.id)] : picks;
  const pick = list[turn % Math.max(1, Math.min(list.length, 12))];
  const quick = useMemo(() => {
    const q = quickMeals(engine, new Date(now).getHours());
    return [...q.ready, ...[...q.fifteen, ...q.twenty].sort((a, b) => Number(b.fit.within) - Number(a.fit.within) || a.extras.length - b.extras.length)];
  }, [engine, now]);
  const fast = quick.filter((r) => r.id !== pick?.id && (!r.meal || r.meal.includes(meal))).slice(0, 3);
  const isPlan = pick && pick === dinnerPlanned;

  function eatOne(id: string) {
    const before = getState();
    const r = eatPortion(before.leftovers, id, Date.now());
    if (!r.entry) return;
    update((st) => ({ leftovers: r.leftovers, diary: [...st.diary, r.entry!] }));
    offerUndo(`Logged ${r.entry.title}`, () => update(() => ({ leftovers: before.leftovers, diary: before.diary })));
    haptic();
  }
  function drop<K extends "leftovers" | "diary">(key: K, id: string, message: string) {
    const before = getState()[key];
    update(() => ({ [key]: (before as { id: string }[]).filter((x) => x.id !== id) }) as never);
    offerUndo(message, () => update(() => ({ [key]: before }) as never));
  }

  return (
    <section class="screen" aria-labelledby="today-h">
      <header class="screen__head">
        <h1 id="today-h">Today</h1>
        <span class="screen__tools">
          <button class="btn btn--quiet btn--small" onClick={() => setSheet("snack")}>
            <Icon.plus /> Log food
          </button>
          <button class="icon-btn" aria-label="Preferences" onClick={() => setSheet("prefs")}>
            <Icon.settings />
          </button>
        </span>
      </header>

      <Readout compact target={next.left} eaten={eaten} day={dayTarget(s.targets)} tolerance={s.targets.tolerance} caption={next.done ? "Today is covered" : entries.length ? `Left today, ${next.mealsLeft} ${next.mealsLeft === 1 ? "meal" : "meals"} to go` : `Target for today, ${s.targets.meals} ${s.targets.meals === 1 ? "meal" : "meals"}`} onEdit={() => setSheet("targets")} />

      {empty && (
        <section class="start" aria-labelledby="start-h">
          <h2 id="start-h">What have you got in?</h2>
          <p>Scan a receipt and this picks meals from your own food.</p>
          <div class="pick__actions">
            <a class="btn btn--primary btn--grow" href="#scan" onClick={go("scan")}>
              Scan a receipt
            </a>
            <a class="btn btn--quiet" href="#scan/type" onClick={go("scan/type")}>
              Type a list
            </a>
          </div>
        </section>
      )}

      {s.leftovers.length > 0 && (
        <section class="block" aria-labelledby="left-h">
          <h2 class="list-head" id="left-h">
            <span>Ready to eat</span>
          </h2>
          <ul class="rows" role="list">
            {[...s.leftovers].sort((a, b) => (eatBy(a, now).daysLeft ?? 99) - (eatBy(b, now).daysLeft ?? 99)).map((l) => {
              const by = eatBy(l, now);
              const late = by.daysLeft != null && by.daysLeft < 0;
              return (
                <li key={l.id} class="row row--act">
                  <span class="row__main">
                    <span class="row__name">{l.title}</span>
                    <span class={`row__sub${by.daysLeft != null && by.daysLeft <= 0 ? " row__sub--now" : ""}`}>
                      {l.portions} {l.portions === 1 ? "portion" : "portions"}. {by.text}
                    </span>
                  </span>
                  {late ? (
                    <button class="btn btn--quiet btn--small" onClick={() => drop("leftovers", l.id, `Binned ${l.title}`)}>
                      Binned it
                    </button>
                  ) : (
                    <button class="btn btn--small" onClick={() => eatOne(l.id)} aria-label={`Eat one portion of ${l.title}`}>
                      Eat one
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {pick && (
        <article class={`pick${s.plate ? " is-plate" : ""}`} key={pick.id} aria-labelledby="pick-h">
          <Stack recipe={pick} />
          <p class="pick__when">{isPlan ? "Planned for tonight" : next.done ? "Next up" : meal === "breakfast" ? "For breakfast" : meal === "lunch" ? "For lunch" : "For dinner"}</p>
          <h2 class="pick__title" id="pick-h">
            {pick.title}
          </h2>
          <p class="pick__why">{why(pick, soon, s.people)}</p>
          <Figures macros={pick.perServing} plate={s.plate} minutes={pick.minutes} />
          <div class="pick__actions">
            <button class={`btn btn--grow ${empty ? "btn--quiet" : "btn--primary"}`} onClick={() => setOpen(pick)}>
              {pick.extras.length ? "See recipe" : "Cook this"}
            </button>
            {list.length > 1 && (
              <button class="btn btn--quiet" onClick={() => { setTurn(turn + 1); haptic(); }}>
                <Icon.swap /> Another
              </button>
            )}
          </div>
        </article>
      )}

      <Week onPlan={() => setSheet("plan")} onOpen={setOpen} />

      {s.diary.length > 0 && <section class="block" aria-labelledby="ate-h">
        <h2 class="list-head" id="ate-h">
          <span>Eaten today</span>
        </h2>
        {entries.length > 0 && (
          <ul class="rows" role="list">
            {entries.map((e) => (
              <EntryRow key={e.id} entry={e} plate={s.plate} onRemove={() => drop("diary", e.id, `Removed ${e.title}`)} />
            ))}
          </ul>
        )}
        {entries.length === 0 && <p class="note">Nothing logged yet today.</p>}
        <Earlier diary={s.diary} now={now} plate={s.plate} />
      </section>}

      {fast.length > 0 && (
        <section class="block" aria-labelledby="quick-h">
          <h2 class="list-head" id="quick-h">
            <span>Quick meals</span>
            <a class="link-btn" href="#quick" onClick={go("quick")}>
              See all
            </a>
          </h2>
          <ul class="week" role="list">
            {fast.map((r) => (
              <li key={r.id} class="week__row">
                <button class="week__hit" onClick={() => setOpen(r)}>
                  <span class="week__day num">
                    {r.minutes} min. {r.extras.length ? `${r.extras.length} to buy` : "You have everything"}
                  </span>
                  <span class="week__title">{r.title}</span>
                  <Stack recipe={r} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <RecipeSheet recipe={open} target={next.target} tolerance={s.targets.tolerance} onClose={() => setOpen(null)} />
      <TargetsSheet open={sheet === "targets"} onClose={() => setSheet(null)} />
      <SnackSheet open={sheet === "snack"} onClose={() => setSheet(null)} />
      <PlanSheet open={sheet === "plan"} onClose={() => setSheet(null)} />
      <PreferencesSheet open={sheet === "prefs"} onClose={() => setSheet(null)} />
    </section>
  );
}

const names = (ids: string[]) => ids.map((id) => FOOD_BY_ID[id].name.toLowerCase());
const and = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : xs[0]);

/** One reason to cook it, the most useful first. */
function why(r: Recipe, soon: string[], people: number): string {
  if (r.extras.length) return r.extras.length > 4 ? `Needs ${r.extras.length} things from the shop.` : `Needs ${and(r.extras.map((x) => x.toLowerCase()))} from the shop.`;
  const uses = [...new Set(soon)].filter((id) => r.ingredients.some((i) => i.foodId === id)).slice(0, 2);
  const all = people > 1 ? `You have enough for ${people}.` : "You have everything.";
  return uses.length ? `Uses your ${and(names(uses))} while ${uses.length > 1 ? "they are" : "it is"} fresh. ${all}` : all;
}

export function Figures(props: { macros: Macros; plate: boolean; minutes: number }) {
  const m = props.macros;
  return (
    <dl class="figures">
      <div class="figures__lead">
        <dt class={props.plate ? "visually-hidden" : ""}>{props.plate ? "Split" : "kcal"}</dt>
        <dd class="num">{props.plate ? <Plate macros={m} /> : Math.round(m.kcal)}</dd>
      </div>
      {(["protein", "carbs", "fat"] as const).map((k) => (
        <div key={k}>
          <dt class={`key key--${k}`}>{k === "protein" ? "Protein" : k === "carbs" ? "Carbs" : "Fat"}</dt>
          <dd class="num">{Math.round(m[k])} g</dd>
        </div>
      ))}
      <div>
        <dt>Time</dt>
        <dd class="num">{props.minutes} min</dd>
      </div>
    </dl>
  );
}

function EntryRow(props: { entry: Entry; plate: boolean; onRemove: () => void }) {
  const e = props.entry;
  return (
    <li class="row row--act">
      <span class="row__main">
        <span class="row__name">{e.title}</span>
        <span class="row__sub num">
          {!props.plate && `${Math.round(e.macros.kcal)} kcal, `}
          {Math.round(e.macros.protein)} g protein
        </span>
      </span>
      <button class="icon-btn" aria-label={`Remove ${e.title}`} onClick={props.onRemove}>
        <Icon.close />
      </button>
    </li>
  );
}

function Earlier(props: { diary: Entry[]; now: number; plate: boolean }) {
  const days = [...new Set(props.diary.map((e) => dayKey(e.at)))].filter((d) => d !== dayKey(props.now)).sort().reverse().slice(0, 14);
  if (!days.length) return null;
  return (
    <details class="sources">
      <summary>Earlier days</summary>
      <ul class="rows" role="list">
        {days.map((d) => {
          const m = eatenOn(props.diary, d);
          return (
            <li key={d} class="row row--act">
              <span class="row__main row__name">{d === dayKey(props.now - DAY) ? "Yesterday" : new Date(`${d}T12:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</span>
              <span class="row__qty num">
                {!props.plate && `${Math.round(m.kcal)} kcal, `}
                {Math.round(m.protein)} g protein
              </span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
