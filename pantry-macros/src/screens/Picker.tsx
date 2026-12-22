/** Choosing dinners for the week: the same filters as Recipes, over everything you could cook. */
import { useMemo, useState } from "preact/hooks";
import { felt, goalTarget, NO_FEEL, type Feel } from "../../shared/feel";
import { findRecipes, refreshed } from "../../shared/kitchen";
import { perMealTarget } from "../../shared/macros";
import { minesFor } from "../../shared/mine";
import { dinnersFor } from "../../shared/plan";
import { isQuick } from "../../shared/quick";
import { cuisineLabel } from "../../shared/recipes";
import { isTraybake } from "../../shared/traybakes";
import type { Recipe } from "../../shared/types";
import { contextOf } from "../kitchen";
import { useStore } from "../store";
import { FeelRow, NothingFits } from "./Feel";

const PAGE = 20;
const KINDS = [
  { id: "all", label: "All dinners" },
  { id: "bakes", label: "Traybakes" },
  { id: "quick", label: "20 min or less" },
  { id: "mine", label: "Yours and saved" },
] as const;
type Kind = (typeof KINDS)[number]["id"];

/**
 * With `picked`, rows tick on and off. Without it, a tap is the choice.
 * `not` leaves out dishes already in the week.
 */
export function DinnerPicker(props: { picked?: Recipe[]; not?: string[]; full?: boolean; onPick: (r: Recipe) => void }) {
  const s = useStore();
  const [kind, setKind] = useState<Kind>("all");
  const [query, setQuery] = useState("");
  const [feel, setFeel] = useState<Feel>(NO_FEEL);
  const [cuisine, setCuisine] = useState<string | null>(null);
  const [count, setCount] = useState(PAGE);
  const tolerance = s.targets.tolerance;

  // a planned dinner aims at a usual meal, not at what today has left
  const list = useMemo(() => {
    const engine = { ...contextOf(s, Date.now()).engine, target: goalTarget(perMealTarget(s.targets), feel.goal) };
    const mine = minesFor(s.mine, engine);
    const saved = s.saved.map((r) => refreshed(r, s.inventory, s.staples, s.spices)).filter((r) => !r.meal || r.meal.includes("dinner"));
    return { usual: perMealTarget(s.targets), all: dinnersFor(engine, mine), own: [...mine, ...saved] };
  }, [s.inventory, s.staples, s.spices, s.targets, s.diets, s.dislikes, s.people, s.mine, s.saved, feel.goal]);

  const pool = findRecipes(kind === "mine" ? list.own : list.all.filter((r) => (kind === "bakes" ? isTraybake(r) : kind === "quick" ? isQuick(r) : true)), query, "any").filter((r) => !props.not?.includes(r.id));
  const shown = felt(pool, feel, tolerance);
  const rows = cuisine ? shown.filter((r) => cuisineLabel(r.cuisine) === cuisine) : shown;
  const on = new Set(props.picked?.map((r) => r.id));
  const again = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setCount(PAGE);
  };
  const clear = () => {
    setFeel(NO_FEEL);
    setCuisine(null);
    setQuery("");
    setKind("all");
    setCount(PAGE);
  };

  return (
    <>
      <div class="find">
        <label class="visually-hidden" for="pick-q">
          Search dinners
        </label>
        <input id="pick-q" class="input" type="search" value={query} onInput={(e) => again(setQuery)((e.target as HTMLInputElement).value)} placeholder="Search dinners" autoComplete="off" enterKeyHint="search" />
        <label class="visually-hidden" for="pick-kind">
          Kind of dinner
        </label>
        <select id="pick-kind" class="input select find__when" value={kind} onChange={(e) => again(setKind)((e.target as HTMLSelectElement).value as Kind)}>
          {KINDS.map((k) => (
            <option key={k.id} value={k.id}>
              {k.label}
            </option>
          ))}
        </select>
      </div>
      <FeelRow id="pick-cuisine" usual={list.usual} recipes={pool} shown={shown} tolerance={tolerance} feel={feel} onFeel={again(setFeel)} cuisine={cuisine} onCuisine={again(setCuisine)} />
      {rows.length === 0 ? (
        <NothingFits what="dinners" onClear={clear} />
      ) : (
        <ul class="rows" role="list" aria-label="Dinners">
          {rows.slice(0, count).map((r) => {
            const words = (
              <span class="row__main">
                <span class="row__name">{r.title}</span>
                <span class="row__sub num">
                  {r.minutes} min, {!s.plate && `${Math.round(r.perServing.kcal)} kcal, `}
                  {Math.round(r.perServing.protein)} g protein. {r.extras.length ? `${r.extras.length} to buy` : "Nothing to buy"}
                </span>
              </span>
            );
            return (
              <li key={r.id} class="row">
                {props.picked ? (
                  <label class="row__hit row__hit--check">
                    <input type="checkbox" checked={on.has(r.id)} disabled={props.full && !on.has(r.id)} onChange={() => props.onPick(r)} />
                    {words}
                  </label>
                ) : (
                  <button class="row__hit" onClick={() => props.onPick(r)}>
                    {words}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {rows.length > count && (
        <button class="btn btn--quiet btn--small" onClick={() => setCount(count + PAGE)}>
          Show {Math.min(PAGE, rows.length - count)} more of {rows.length}
        </button>
      )}
    </>
  );
}
