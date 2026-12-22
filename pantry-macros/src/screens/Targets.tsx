import { useEffect, useRef } from "preact/hooks";
import { atwater, consistency, PRESET_ORDER, PRESETS, type TargetSettings } from "../../shared/macros";
import type { Macros } from "../../shared/foods";
import { update, useStore } from "../store";
import { Readout, Sheet, Stepper, Toggle } from "../ui";

export function TargetsReadout(props: { target: Macros; resized: boolean; onEdit: () => void }) {
  const s = useStore();
  const t = s.targets;
  const target = props.target;
  const name = t.preset === "custom" ? "Custom" : PRESETS[t.preset].label;
  return (
    <>
      <Readout
        target={target}
        compact
        tolerance={t.tolerance}
        caption={props.resized ? "Next meal, resized for today" : `${name}, per meal, ±${t.tolerance}%`}
        onEdit={props.onEdit}
      />
      <PresetChips />
    </>
  );
}

function PresetChips() {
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
        <button key={id} class="chip" role="radio" aria-checked={s.targets.preset === id} onClick={() => applyPreset(id)}>
          {PRESETS[id].label}
        </button>
      ))}
    </div>
  );
}

function applyPreset(id: keyof typeof PRESETS) {
  update((s) => {
    const day = PRESETS[id].day;
    const values = s.targets.mode === "day" ? { ...day } : scale(day, 1 / s.targets.meals);
    return { targets: { ...s.targets, preset: id, values } };
  });
}

const scale = (m: Macros, k: number): Macros => ({ kcal: Math.round(m.kcal * k), protein: Math.round(m.protein * k), carbs: Math.round(m.carbs * k), fat: Math.round(m.fat * k) });

const FIELDS: { key: keyof Macros; label: string; unit: string }[] = [
  { key: "kcal", label: "Energy", unit: "kcal" },
  { key: "protein", label: "Protein", unit: "g" },
  { key: "carbs", label: "Carbohydrate", unit: "g" },
  { key: "fat", label: "Fat", unit: "g" },
];

export function TargetsSheet(props: { open: boolean; onClose: () => void }) {
  const s = useStore();
  const t = s.targets;
  const check = consistency(t.values);
  const set = (patch: Partial<TargetSettings>) => update((st) => ({ targets: { ...st.targets, ...patch } }));

  /** With calories hidden, they follow the macros, so the target always adds up. */
  function setMacro(key: keyof Macros, v: number) {
    const values = { ...t.values, [key]: v };
    set({ preset: "custom", values: s.plate ? { ...values, kcal: Math.round(atwater(values)) } : values });
  }

  function setMode(mode: "day" | "meal") {
    if (mode === t.mode) return;
    const k = mode === "meal" ? 1 / t.meals : t.meals;
    set({ mode, values: scale(t.values, k) });
  }

  return (
    <Sheet open={props.open} title="Targets" onClose={props.onClose} tall actions={<button class="btn btn--primary btn--wide" onClick={props.onClose}>Done</button>}>
      <PresetChips />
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
                value={Math.round(t.values[f.key])}
                onInput={(e) => {
                  const v = Number((e.target as HTMLInputElement).value);
                  if (Number.isFinite(v)) setMacro(f.key, Math.max(0, v));
                }}
              />
              <span class="field__unit">{f.unit}</span>
            </span>
          </label>
        ))}
      </div>

      <Toggle label="Hide calories" hint="See each recipe as a split plate instead" checked={s.plate} onChange={(plate) => update(() => ({ plate }))} />

      {!check.ok && !s.plate && (
        <div class="alert" role="status">
          <p>
            These macros add up to <strong class="num">{check.implied} kcal</strong> at 4, 4 and 9 kcal per gram, {Math.abs(Math.round(check.diffPct))}% {check.diffPct > 0 ? "more" : "less"} than your <span class="num">{Math.round(t.values.kcal)}</span> kcal.
          </p>
          <button class="btn btn--quiet btn--small" onClick={() => set({ values: { ...t.values, kcal: check.implied } })}>
            Use {check.implied} kcal
          </button>
        </div>
      )}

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
      <p class="fineprint">Presets are starting points for an adult who trains, about 80 kg. Change any number to suit you.</p>
    </Sheet>
  );
}
