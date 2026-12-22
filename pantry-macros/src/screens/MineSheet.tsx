import { useMemo } from "preact/hooks";
import { perMealTarget } from "../../shared/macros";
import { readIngredients, toRecipe, type MyRecipe } from "../../shared/mine";
import { spoons } from "../../shared/spices";
import { haptic } from "../haptic";
import { getState, uid, update, useStore } from "../store";
import { Readout, Sheet, Stepper } from "../ui";
import { offerUndo } from "../undo";

const MEALS = ["breakfast", "lunch", "dinner"] as const;
export const blank = (): MyRecipe => ({ id: `mine-${uid()}`, title: "", serves: 2, minutes: 30, meal: ["dinner"], ingredients: "", method: "" });

/** Open the form: a new recipe, a draft left half written, or one of yours to edit. */
export const writeMine = (recipe?: MyRecipe) => update((s) => ({ draft: recipe ?? s.draft ?? blank(), writing: true }));

/** Write a recipe down. Every keystroke is kept, so closing the sheet loses nothing. */
export function MineSheet() {
  const s = useStore();
  const d = s.draft;
  const lines = useMemo(() => (d ? readIngredients(d.ingredients) : []), [d?.ingredients]);
  const recipe = useMemo(
    () => (d ? toRecipe(d, { inventory: s.inventory, staples: s.staples, spices: s.spices, target: perMealTarget(s.targets), tolerance: s.targets.tolerance }) : null),
    [d, s.inventory, s.staples, s.spices, s.targets],
  );
  if (!s.writing || !d || !recipe) return null;
  const set = (patch: Partial<MyRecipe>) => update((st) => ({ draft: { ...st.draft!, ...patch } }));
  const editing = s.mine.some((m) => m.id === d.id);
  const ready = d.title.trim() !== "" && lines.length > 0;
  const close = () => update((st) => ({ writing: false, ...(editing || (!st.draft?.title && !st.draft?.ingredients && !st.draft?.method) ? { draft: null } : {}) }));

  function save() {
    const before = getState().mine;
    update((st) => ({ mine: editing ? st.mine.map((m) => (m.id === d!.id ? d! : m)) : [d!, ...st.mine], draft: null, writing: false }));
    offerUndo(editing ? "Recipe updated" : `Added ${d!.title.trim()} to your recipes`, () => update(() => ({ mine: before })));
    haptic();
  }
  function remove() {
    const before = getState().mine;
    update((st) => ({ mine: st.mine.filter((m) => m.id !== d!.id), draft: null, writing: false }));
    offerUndo(`Deleted ${d!.title.trim() || "your recipe"}`, () => update(() => ({ mine: before })));
  }

  return (
    <Sheet
      open
      tall
      title={editing ? "Edit your recipe" : "Your recipe"}
      onClose={close}
      actions={
        <>
          {editing && (
            <button class="btn btn--quiet" onClick={remove}>
              Delete
            </button>
          )}
          <button class="btn btn--primary btn--grow" onClick={save} disabled={!ready}>
            {editing ? "Save changes" : "Add to recipes"}
          </button>
        </>
      }
    >
      <label class="field">
        <span class="field__label">Name</span>
        <input class="input" value={d.title} onInput={(e) => set({ title: e.currentTarget.value })} placeholder="Mum's chicken curry" autoComplete="off" />
      </label>
      <div class="row-field">
        <span>Serves</span>
        <Stepper label="Serves" value={d.serves} min={1} max={12} onChange={(serves) => set({ serves })} />
      </div>
      <div class="row-field">
        <span>Minutes to make</span>
        <Stepper label="Minutes" value={d.minutes} min={5} max={240} step={5} onChange={(minutes) => set({ minutes })} />
      </div>
      <div class="chips chips--wrap" role="group" aria-label="Good for">
        {MEALS.map((m) => (
          <button key={m} class="chip" aria-pressed={d.meal.includes(m)} onClick={() => set({ meal: d.meal.includes(m) ? d.meal.filter((x) => x !== m) : [...d.meal, m] })}>
            {m[0].toUpperCase() + m.slice(1)}
          </button>
        ))}
      </div>
      <label class="field">
        <span class="field__label">Ingredients for all {d.serves === 1 ? "of it" : `${d.serves} servings`}, one a line</span>
        <textarea class="input input--area" rows={6} value={d.ingredients} onInput={(e) => set({ ingredients: e.currentTarget.value })} placeholder={"400g chicken breast\n1 onion\n1 tbsp olive oil\n2 tsp curry powder"} autoComplete="off" spellcheck={false} />
      </label>
      {lines.length > 0 && (
        <ul class="read" role="list" aria-label="How each line was read">
          {lines.map((l, n) => (
            <li key={n} class={l.problem ? "read__odd" : undefined}>
              <span class="read__name">{l.name}</span>
              <span class="read__what">{l.problem === "unknown" ? "Not in the food tables, so not counted" : l.problem === "amount" ? "Add an amount, such as 200g" : l.spice ? spoons(l.tsp!) : `${l.grams! < 2 ? "a little" : `${Math.round(l.grams!)} g`}`}</span>
            </li>
          ))}
        </ul>
      )}
      {recipe.perServing.kcal > 0 && <Readout target={perMealTarget(s.targets)} actual={recipe.perServing} tolerance={s.targets.tolerance} caption="Per serving, against your target" />}
      <label class="field">
        <span class="field__label">Method, one step a line</span>
        <textarea class="input input--area" rows={6} value={d.method} onInput={(e) => set({ method: e.currentTarget.value })} placeholder={"Fry the onion for 8 minutes.\nAdd the chicken and curry powder."} />
      </label>
      <p class="fineprint">Write a time in a step, such as 8 minutes, and cook mode gives it a timer. Your recipes stay on this phone.</p>
    </Sheet>
  );
}
