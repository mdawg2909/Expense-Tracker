import { useState } from "preact/hooks";
import type { Quick } from "../../shared/quick";
import type { Recipe } from "../../shared/types";

const FIRST = 6;

/** Quick meals: a view on Recipes. What you can cook now, then what needs a shop. */
export function QuickView(props: { quick: Quick; floor: number; label: (r: Recipe) => preact.JSX.Element }) {
  const q = props.quick;
  const [all, setAll] = useState<string[]>([]);
  const groups = [
    { name: "Ready to cook now", list: q.ready },
    { name: "15 minutes, after a shop", list: q.fifteen },
    { name: "20 minutes, after a shop", list: q.twenty },
  ].filter((g) => g.list.length);
  return (
    <>
      <p class="note">
        20 minutes or less, with at least <span class="num">{props.floor} g</span> of protein{q.ready.some((r) => r.origin === "mine") ? ", plus your own recipes." : " each."}
        {q.ready.length === 0 && " Your pantry makes none yet, so these need a shop."}
      </p>
      {groups.map((g) => {
        const open = all.includes(g.name);
        return (
          <section key={g.name} class="cuisine" aria-label={g.name}>
            <h2 class="list-head">
              <span>{g.name}</span>
              <span class="list-head__count num">{g.list.length}</span>
            </h2>
            <ul class="labels" role="list">
              {g.list.slice(0, open ? undefined : FIRST).map(props.label)}
            </ul>
            {!open && g.list.length > FIRST && (
              <button class="btn btn--quiet btn--small" onClick={() => setAll([...all, g.name])}>
                Show {g.list.length - FIRST} more
              </button>
            )}
          </section>
        );
      })}
    </>
  );
}
