import { useEffect, useRef, useState } from "preact/hooks";
import { editTarget, partsOf, rangeFor } from "../../shared/budget";
import { atwater, PRESET_ORDER, PRESETS, withPreset, type TargetSettings } from "../../shared/macros";
import type { Macros } from "../../shared/foods";
import { getState, update, useStore } from "../store";
import { Readout, Sheet, Stepper, Toggle } from "../ui";

export function TargetsReadout(props: { target: Macros; resized: boolean; goal?: string; onEdit: () => void }) {
  const s = useStore();
  const t = s.targets;
  const target = props.target;
  const name = t.preset === "custom" ? "Custom" : PRESETS[t.preset].label;
  return (
    <Readout
      target={target}
      compact
      slim
      tolerance={t.tolerance}
      caption={props.goal ? `${props.goal} portions, for now` : props.resized ? "Next meal, resized for today" : `${name}, per meal, ±${t.tolerance}%`}
      onEdit={props.onEdit}
    />
  );
}

function PresetChips(props: { onPick: () => void }) {
  const s = useStore();
  // the chosen preset is always in view, not cut off at the edge
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = row.current;
    const on = el?.querySelector<HTMLElement>("[aria-checked=true]");
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [s.targets.preset]);
  return (
    <div class="chips" role="radiogroup" aria-label="Macro preset" ref={row}>
      {PRESET_ORDER.map((id) => (
        <button key={id} class="chip" role="radio" aria-checked={s.targets.preset === id} onClick={() => { applyPreset(id); props.onPick(); }}>
          {PRESETS[id].label}
        </button>
      ))}
    </div>
  );
}

function applyPreset(id: keyof typeof PRESETS) {
  update((s) => ({ targets: withPreset(s.targets, id) }));
}

// not rounded, so switching to per meal and back gives the same day
const scale = (m: Macros, k: number): Macros => ({ kcal: m.kcal * k, protein: m.protein * k, carbs: m.carbs * k, fat: m.fat * k });

const FIELDS: { key: keyof Macros; label: string; unit: string }[] = [
  { key: "kcal", label: "Energy", unit: "kcal" },
  { key: "protein", label: "Protein", unit: "g" },
  { key: "carbs", label: "Carbohydrate", unit: "g" },
  { key: "fat", label: "Fat", unit: "g" },
];

export function TargetsSheet(props: { open: boolean; onClose: () => void }) {
  const s = useStore();
  const t = s.targets;
  const set = (patch: Partial<TargetSettings>) => update((st) => ({ targets: { ...st.targets, ...patch } }));

  // a number counts once it is typed in full, so "2" on the way to "200" moves nothing
  const [draft, setDraft] = useState<{ key: keyof Macros; text: string } | null>(null);
  const [note, setNote] = useState("");
  const heldAt = useRef(0);
  const n = (v: number) => Math.round(v).toLocaleString("en-GB");
  const allowed = (key: keyof Macros, values: Macros) => {
    const [lo, hi] = rangeFor(values, key, partsOf(t), s.plate);
    const f = FIELDS.find((x) => x.key === key)!;
    const where = key === "kcal" ? (t.mode === "day" ? " a day" : " a meal") : s.plate ? "" : ` on ${n(values.kcal)} kcal`;
    return `${f.label} can be ${n(lo)} to ${n(hi)} ${f.unit}${where}`;
  };
  const [lo, hi] = draft ? rangeFor(t.values, draft.key, partsOf(t), s.plate) : [0, 0];
  const out = !!draft && draft.text !== "" && (Number(draft.text) < lo || Number(draft.text) > hi);

  function commit() {
    if (!draft) return;
    setDraft(null);
    const now = getState().targets;
    if (draft.text.trim() === "" || !Number.isFinite(Number(draft.text)) || Number(draft.text) === Math.round(now.values[draft.key])) return setNote("");
    const { values, held } = editTarget(now.values, draft.key, Number(draft.text), partsOf(now), s.plate);
    set({ preset: "custom", values });
    const f = FIELDS.find((x) => x.key === draft.key)!;
    setNote(held ? `${f.label} set to ${n(values[draft.key])} ${f.unit}. ${allowed(draft.key, now.values)}.` : "");
    if (held) heldAt.current = Date.now();
  }

  /** Closing right after a number was changed for you would hide that it was, so that tap only shows it. */
  function close() {
    commit();
    if (Date.now() - heldAt.current < 600) return;
    setNote("");
    props.onClose();
  }

  function setMode(mode: "day" | "meal") {
    commit();
    const now = getState().targets;
    if (mode === now.mode) return;
    setNote("");
    set({ mode, values: scale(now.values, mode === "meal" ? 1 / now.meals : now.meals) });
  }

  return (
    <Sheet open={props.open} title="Targets" onClose={close} tall actions={<button class="btn btn--primary btn--wide" onClick={close}>Done</button>}>
      <PresetChips onPick={() => { setDraft(null); setNote(""); }} />
      <fieldset class="seg">
        <legend>Targets are</legend>
        <input type="radio" name="mode" id="mode-day" checked={t.mode === "day"} onChange={() => setMode("day")} />
        <label for="mode-day">Per day</label>
        <input type="radio" name="mode" id="mode-meal" checked={t.mode === "meal"} onChange={() => setMode("meal")} />
        <label for="mode-meal">Per meal</label>
      </fieldset>

      <div class="fields">
        {FIELDS.filter((f) => !s.plate || f.key !== "kcal").map((f) => (
          <label class="field" key={f.key}>
            <span class="field__label">{f.label}</span>
            <span class="field__box">
              <input
                class="num"
                type="number"
                inputMode="numeric"
                min={0}
                step={f.key === "kcal" ? 10 : 1}
                value={draft?.key === f.key ? draft.text : Math.round(t.values[f.key])}
                aria-invalid={(draft?.key === f.key && out) || undefined}
                aria-describedby="targets-sum"
                onInput={(e) => setDraft({ key: f.key, text: (e.target as HTMLInputElement).value })}
                onBlur={commit}
                onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              />
              <span class="field__unit">{f.unit}</span>
            </span>
          </label>
        ))}
      </div>

      <p class={out || note ? "alert" : "note"} id="targets-sum" role="status">
        {draft
          ? `${allowed(draft.key, t.values)}.`
          : note || (s.plate ? "Each macro is held to a share of the plate that can be eaten." : `${n(t.values.protein)} g protein, ${n(t.values.carbs)} g carbs and ${n(t.values.fat)} g fat make ${n(atwater(t.values))} kcal.`)}
      </p>

      <Toggle label="Hide calories" hint="See each recipe as a split plate instead" checked={s.plate} onChange={(plate) => update(() => ({ plate }))} />

      <div class="row-field">
        <span>Tolerance, either way</span>
        <Stepper label="Tolerance" value={t.tolerance} min={2} max={30} onChange={(v) => set({ tolerance: v })} format={(v) => `${v}%`} />
      </div>
      {t.mode === "day" && (
        <div class="row-field">
          <span>Meals a day</span>
          <Stepper label="Meals a day" value={t.meals} min={1} max={6} onChange={(v) => set({ meals: v })} />
        </div>
      )}
      <p class="fineprint">Presets are starting points for an adult who trains, about 80 kg. Change any number and the rest move to fit your calories: protein stays put, carbs and fat share what is left. The limits are general ones for adults, not medical advice.</p>
    </Sheet>
  );
}
