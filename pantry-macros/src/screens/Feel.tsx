/** The filter row every recipe list shares: a cuisine, a goal, and tastes. It scrolls sideways, so it stays one line. */
import { GOALS, goalsFor, NO_FEEL, tagsFor, toggleTag, type Feel } from "../../shared/feel";
import { cuisineLabel, cuisinesOf } from "../../shared/recipes";
import type { Macros } from "../../shared/foods";
import type { Recipe } from "../../shared/types";
import { haptic } from "../haptic";

/** `usual` is your own plate. `recipes` is the whole list; `shown` is what the goal and tastes leave of it, before the cuisine. */
export function FeelRow(props: { id: string; usual: Macros; recipes: Recipe[]; shown: Recipe[]; tolerance: number; feel: Feel; onFeel: (f: Feel) => void; cuisine: string | null; onCuisine: (c: string | null) => void }) {
  const { feel, cuisine } = props;
  const groups = cuisinesOf(props.shown);
  const tags = tagsFor(cuisine ? props.recipes.filter((r) => cuisineLabel(r.cuisine) === cuisine) : props.recipes, feel, props.tolerance);
  const set = (f: Feel) => {
    props.onFeel(f);
    haptic();
  };
  const able = goalsFor(props.usual);
  // chosen chips can scroll out of sight, so they are named again below, with the way back
  const on = [...GOALS.filter((g) => feel.goal === g.id).map((g) => `${g.label} portions`), ...tags.filter((t) => feel.tags.includes(t.id)).map((t) => t.label), ...(cuisine ? [cuisine] : [])];
  const count = cuisine ? props.shown.filter((r) => cuisineLabel(r.cuisine) === cuisine).length : props.shown.length;
  return (
    <div class="feel">
    <div class="chips" role="group" aria-label="What you feel like">
      {(groups.length > 1 || cuisine || on.length > 0) && (
        <>
          <label class="visually-hidden" for={props.id}>
            Cuisine
          </label>
          <select id={props.id} class="input select" value={cuisine ?? ""} onChange={(e) => props.onCuisine((e.target as HTMLSelectElement).value || null)}>
            <option value="">All cuisines ({props.shown.length})</option>
            {cuisine && !groups.some((g) => g.cuisine === cuisine) && <option value={cuisine}>{cuisine} (0)</option>}
            {groups.map((g) => (
              <option key={g.cuisine} value={g.cuisine}>
                {g.cuisine} ({g.count})
              </option>
            ))}
          </select>
        </>
      )}
      {GOALS.filter((g) => feel.goal === g.id || able.includes(g)).map((g) => (
        <button key={g.id} class="chip" aria-pressed={feel.goal === g.id} onClick={() => set({ ...feel, goal: feel.goal === g.id ? null : g.id })}>
          {g.label}
        </button>
      ))}
      {tags.map((t) => (
        <button key={t.id} class="chip" aria-pressed={feel.tags.includes(t.id)} onClick={() => set(toggleTag(feel, t.id))}>
          {t.label}
        </button>
      ))}
    </div>
    {on.length > 0 && (
      <p class="feel__on" role="status">
        <span>
          <strong class="num">{count}</strong> for {on.join(", ")}
        </span>
        <button class="link-btn" onClick={() => { props.onCuisine(null); set(NO_FEEL); }}>
          Clear
        </button>
      </p>
    )}
    </div>
  );
}

export function NothingFits(props: { what: string; onClear: () => void }) {
  return (
    <div class="empty">
      <h2>No {props.what} fit all of that</h2>
      <p>Take one choice off, or start again.</p>
      <button class="btn btn--quiet" onClick={props.onClear}>
        Clear the choices
      </button>
    </div>
  );
}
