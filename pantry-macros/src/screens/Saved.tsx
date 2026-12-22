import type { Recipe } from "../../shared/types";
import { RecipeLabel } from "./Recipes";

/** Yours and the ones you kept: a view on Recipes. */
export function SavedView(props: { mine: Recipe[]; saved: Recipe[]; soon: string[]; onOpen: (id: string) => void; onBrowse: () => void }) {
  const groups = [
    { name: "Yours", list: props.mine },
    { name: "Kept from the library", list: props.saved },
  ].filter((g) => g.list.length);
  if (!groups.length)
    return (
      <div class="empty">
        <h2>Nothing saved yet</h2>
        <p>Open a recipe and tap Save to keep it here, or tap Add yours to write down one of your own.</p>
        <button class="btn btn--quiet" onClick={props.onBrowse}>
          Browse recipes
        </button>
      </div>
    );
  return (
    <>
      {groups.map((g) => (
        <section key={g.name} class="cuisine" aria-label={g.name}>
          <h2 class="list-head">
            <span>{g.name}</span>
            <span class="list-head__count num">{g.list.length}</span>
          </h2>
          <ul class="labels" role="list">
            {g.list.map((r) => (
              <RecipeLabel key={r.id} recipe={r} soon={props.soon} onOpen={() => props.onOpen(r.id)} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
