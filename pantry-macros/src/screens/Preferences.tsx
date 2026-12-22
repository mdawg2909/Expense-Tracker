import { useState } from "preact/hooks";
import { makeBackup, readBackup } from "../../shared/backup";
import { DIETS } from "../../shared/diet";
import { FOOD_BY_ID, matchFood } from "../../shared/foods";
import { getState, hydrate, update, useStore } from "../store";
import { Icon, Sheet, Stepper, Toggle } from "../ui";
import { offerUndo } from "../undo";

export function PreferencesSheet(props: { open: boolean; onClose: () => void }) {
  const s = useStore();
  const [text, setText] = useState("");
  const [said, setSaid] = useState<string | null>(null);

  function dislike(e: Event) {
    e.preventDefault();
    const f = matchFood(text)?.food;
    if (!f) return setSaid(`“${text.trim()}” is not in any recipe, so there is nothing to leave out.`);
    update((st) => ({ dislikes: [...new Set([...st.dislikes, f.id])] }));
    setText("");
    setSaid(null);
  }

  async function backup() {
    const name = `pantry-macros-${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([makeBackup(getState(), Date.now())], name, { type: "application/json" });
    try {
      if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      setSaid("Saved to your downloads.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setSaid("Could not save the backup. Try again from Safari.");
    }
  }

  async function restore(e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    const data = readBackup(await file.text());
    if (!data) return setSaid("That file is not a Pantry Macros backup. Nothing was changed.");
    const before = getState();
    update((st) => ({ ...hydrate(data), photos: st.photos }));
    props.onClose();
    offerUndo("Restored your backup", () => update(() => before));
  }

  return (
    <Sheet open={props.open} title="Preferences" onClose={props.onClose} tall actions={<button class="btn btn--primary btn--wide" onClick={props.onClose}>Done</button>}>
      <div class="row-field">
        <span>You cook for</span>
        <Stepper label="People you cook for" value={s.people} min={1} max={8} onChange={(people) => update(() => ({ people }))} />
      </div>
      <Toggle label="Hide calories" hint="See each recipe as a split plate instead" checked={s.plate} onChange={(plate) => update(() => ({ plate }))} />

      <h3 class="sub">Food you do not eat</h3>
      <div class="chips chips--wrap" role="group" aria-label="Diets">
        {DIETS.map((d) => {
          const on = s.diets.includes(d.id);
          return (
            <button key={d.id} class="chip" aria-pressed={on} onClick={() => update((st) => ({ diets: on ? st.diets.filter((x) => x !== d.id) : [...st.diets, d.id] }))}>
              {d.label}
            </button>
          );
        })}
      </div>
      <form class="add-row" onSubmit={dislike}>
        <label class="visually-hidden" for="dislike">
          A food to leave out
        </label>
        <input id="dislike" class="input" value={text} onInput={(e) => { setText((e.target as HTMLInputElement).value); setSaid(null); }} placeholder="Mushrooms" autoComplete="off" enterKeyHint="done" />
        <button class="btn btn--quiet" type="submit" disabled={!text.trim()}>
          Leave out
        </button>
      </form>
      {s.dislikes.length > 0 && (
        <div class="chips chips--wrap" role="group" aria-label="Left out">
          {s.dislikes.map((id) => (
            <button key={id} class="chip chip--remove" aria-label={`Allow ${FOOD_BY_ID[id]?.name ?? id} again`} onClick={() => update((st) => ({ dislikes: st.dislikes.filter((x) => x !== id) }))}>
              {FOOD_BY_ID[id]?.name ?? id} <Icon.close />
            </button>
          ))}
        </div>
      )}
      <p class="note">Recipes and plans leave these out. Your own recipes stay. If you have an allergy, still read every label: brands differ.</p>

      <h3 class="sub">Backup</h3>
      <p class="note">Everything lives on this phone only. Save a copy to Files or iCloud, and open it here on a new one.</p>
      <div class="dock__row">
        <button class="btn btn--quiet" onClick={backup}>
          Save a backup
        </button>
        <label class="btn btn--quiet">
          <input class="visually-hidden" type="file" accept="application/json,.json" onChange={restore} />
          Restore
        </label>
      </div>
      {said && (
        <p class="alert" role="status">
          {said}
        </p>
      )}
    </Sheet>
  );
}
