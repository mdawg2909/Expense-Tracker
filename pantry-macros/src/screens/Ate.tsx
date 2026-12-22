/** Logging food: a portion of what you just cooked, or anything else you ate. */
import { useEffect, useState } from "preact/hooks";
import { snackProblem } from "../../shared/budget";
import { ateRecipe, keepLeftovers, readSnack, type Entry } from "../../shared/diary";
import type { Macros } from "../../shared/foods";
import { atwater } from "../../shared/macros";
import { takeOut } from "../../shared/pantry";
import type { Recipe } from "../../shared/types";
import { haptic } from "../haptic";
import { getState, uid, update, useStore } from "../store";
import { Sheet, Stepper, Toggle } from "../ui";
import { offerUndo } from "../undo";

const half = (v: number) => (v % 1 ? `${Math.floor(v) || ""}½` : String(v));

/** After cooking: what you ate, what is left, and the pantry brought up to date. */
export function AteSheet(props: { recipe: Recipe | null; servings: number; onClose: () => void; onDone: () => void }) {
  const s = useStore();
  const r = props.recipe;
  const [ate, setAte] = useState(1);
  const [left, setLeft] = useState(0);
  const [frozen, setFrozen] = useState(false);
  useEffect(() => {
    setAte(1);
    setLeft(Math.max(0, props.servings - Math.max(1, s.people)));
    setFrozen(false);
  }, [r?.id, props.servings]);
  if (!r) return null;
  const others = props.servings - ate - left;

  function save() {
    const { inventory, diary, leftovers, plan } = getState();
    const now = Date.now();
    update((st) => ({
      inventory: takeOut(st.inventory, r!, props.servings),
      diary: ate > 0 ? [...st.diary, ateRecipe(r!, ate, now)] : st.diary,
      leftovers: left > 0 ? [...st.leftovers, keepLeftovers(r!, left, now, frozen)] : st.leftovers,
      plan: st.plan && { ...st.plan, meals: markDone(st.plan.meals, r!.id) },
    }));
    offerUndo(left > 0 ? `Logged it, and kept ${half(left)} for later` : "Logged it, and updated your pantry", () => update(() => ({ inventory, diary, leftovers, plan })));
    haptic();
    props.onDone();
  }
  return (
    <Sheet open title="How did it go?" onClose={props.onClose} actions={<button class="btn btn--primary btn--wide" onClick={save}>Save</button>}>
      <p class="sheet__lead">
        You made {props.servings} {props.servings === 1 ? "serving" : "servings"} of {r.title}.
      </p>
      <div class="row-field">
        <span>You ate</span>
        <Stepper label="Servings you ate" value={ate} min={0} max={props.servings - left} step={0.5} onChange={setAte} format={half} />
      </div>
      <div class="row-field">
        <span>Left over</span>
        <Stepper label="Servings left over" value={left} min={0} max={props.servings - ate} step={0.5} onChange={setLeft} format={half} />
      </div>
      {left > 0 && <Toggle label="Freeze the rest" hint={r.ingredients.some((i) => i.foodId === "basmati-rice") ? "Rice keeps one day in the fridge. Cool it within an hour" : "It keeps two days in the fridge"} checked={frozen} onChange={setFrozen} />}
      {others > 0 && <p class="note">{half(others)} went to other people.</p>}
    </Sheet>
  );
}

function markDone<T extends { recipe: Recipe; done?: boolean }>(meals: T[], id: string): T[] {
  const at = meals.findIndex((m) => !m.done && m.recipe.id === id);
  return meals.map((m, i) => (i === at ? { ...m, done: true } : m));
}

const EMPTY = { kcal: "", protein: "", carbs: "", fat: "" };

/** Anything not cooked from a recipe: typed as food, or as the numbers off a packet or menu. */
export function SnackSheet(props: { open: boolean; onClose: () => void }) {
  const s = useStore();
  const [text, setText] = useState("");
  const [numbers, setNumbers] = useState(false);
  const [n, setN] = useState(EMPTY);
  const read = numbers ? null : readSnack(text);
  const typed: Macros = { kcal: Number(n.kcal) || 0, protein: Number(n.protein) || 0, carbs: Number(n.carbs) || 0, fat: Number(n.fat) || 0 };
  if (!typed.kcal) typed.kcal = atwater(typed);
  const problem = numbers ? snackProblem(typed) : null;
  const macros = numbers ? typed : read?.macros;
  const again = [...new Map([...s.diary].reverse().filter((e) => !e.recipeId).map((e) => [e.title, e])).values()].slice(0, 5);

  function log(e: Pick<Entry, "title" | "macros">) {
    const before = getState().diary;
    update((st) => ({ diary: [...st.diary, { id: uid(), at: Date.now(), title: e.title, macros: e.macros }] }));
    offerUndo(`Logged ${e.title}`, () => update(() => ({ diary: before })));
    haptic();
    setText("");
    setN(EMPTY);
    props.onClose();
  }
  return (
    <Sheet
      open={props.open}
      title="What did you eat?"
      onClose={props.onClose}
      actions={
        <button class="btn btn--primary btn--wide" disabled={!macros || macros.kcal <= 0 || problem !== null} onClick={() => log({ title: numbers ? text.trim() || "Something else" : read!.title, macros: macros! })}>
          Log it
        </button>
      }
    >
      <label class="field">
        <span class="field__label">{numbers ? "What was it?" : "With amounts if you know them"}</span>
        <input class="input" value={text} onInput={(e) => setText((e.target as HTMLInputElement).value)} placeholder={numbers ? "Burrito" : "2 eggs, 1 banana"} autoComplete="off" data-autofocus />
      </label>
      <Toggle label="I have the numbers" hint="From a packet, a menu or a shake" checked={numbers} onChange={setNumbers} />
      {numbers && (
        <div class="fields">
          {(["protein", "carbs", "fat", ...(s.plate ? [] : (["kcal"] as const))] as const).map((k) => (
            <label class="field" key={k}>
              <span class="field__label">{{ protein: "Protein", carbs: "Carbohydrate", fat: "Fat", kcal: "Energy, if you know it" }[k]}</span>
              <span class="field__box">
                <input class="num" type="number" inputMode="decimal" min={0} value={n[k]} onInput={(e) => setN({ ...n, [k]: (e.target as HTMLInputElement).value })} />
                <span class="field__unit">{k === "kcal" ? "kcal" : "g"}</span>
              </span>
            </label>
          ))}
        </div>
      )}
      {problem && (
        <p class="alert" role="status">
          {problem === "size"
            ? "That is too much for one thing you ate. Check the numbers, and that they are for your portion."
            : s.plate
              ? "Those numbers do not add up. Check them against the packet."
              : `Those macros come to ${Math.round(atwater(typed))} kcal, well over the ${Math.round(typed.kcal)} you typed. Check them against the packet.`}
        </p>
      )}
      {read && (
        <div aria-live="polite" class="block">
          {read.macros.kcal > 0 && (
            <p class="tally num">
              {!s.plate && <strong>{Math.round(read.macros.kcal)} kcal</strong>}
              <span>{Math.round(read.macros.protein)} g protein</span>
              <span>{Math.round(read.macros.carbs)} g carbs</span>
              <span>{Math.round(read.macros.fat)} g fat</span>
            </p>
          )}
          {read.unknown.length > 0 && <p class="alert">Not counted: {read.unknown.join(", ").toLowerCase()}. Add an amount, or use the numbers from the packet.</p>}
        </div>
      )}
      {!text && !numbers && again.length > 0 && (
        <div class="chips chips--wrap" role="group" aria-label="Log again">
          {again.map((e) => (
            <button key={e.id} class="chip" onClick={() => log(e)}>
              {e.title}
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}

