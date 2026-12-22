import { useState } from "preact/hooks";
import type { Traybakes } from "../../shared/traybakes";
import type { Recipe } from "../../shared/types";

const FIRST = 4;

/** Traybakes: a view on Recipes. The ones you can walk away from, then the ones that need you back once. */
export function TraybakeView(props: { bakes: Traybakes; label: (r: Recipe) => preact.JSX.Element }) {
  const { forget, later } = props.bakes;
  const [all, setAll] = useState(false);
  if (!forget.length && !later.length)
    return (
      <div class="empty">
        <h2>No traybakes fit</h2>
        <p>These are all chicken, so your food preferences or protein target may leave them out.</p>
      </div>
    );
  return (
    <>
      {forget.length > 0 && (
        <section class="cuisine" aria-label="Set and forget">
          <h2 class="list-head">
            <span>Set and forget</span>
            <span class="list-head__count num">{forget.length}</span>
          </h2>
          <p class="note">Chicken, potatoes and veg go in together. One timer, 35 minutes, nothing to turn or add.</p>
          <ul class="labels" role="list">
            {forget.map(props.label)}
          </ul>
        </section>
      )}
      {later.length > 0 && (
        <section class="cuisine" aria-label="Add the chicken part way">
          <h2 class="list-head">
            <span>Add the chicken part way</span>
            <span class="list-head__count num">{later.length}</span>
          </h2>
          <p class="note">The potatoes get a head start, so these suit chicken breast too.</p>
          <ul class="labels" role="list">
            {later.slice(0, all ? undefined : FIRST).map(props.label)}
          </ul>
          {!all && later.length > FIRST && (
            <button class="btn btn--quiet btn--small" onClick={() => setAll(true)}>
              Show {later.length - FIRST} more
            </button>
          )}
        </section>
      )}
    </>
  );
}
