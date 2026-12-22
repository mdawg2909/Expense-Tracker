import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Macros } from "../shared/foods";
import type { Recipe } from "../shared/types";
import { fitAgainst } from "../shared/macros";
import { plateShares, verdict } from "../shared/plate";
import { haptic } from "./haptic";
import { update, useStore } from "./store";
import { holdUndo, undoNow, useUndo } from "./undo";

/* ------------------------------------------------------------------ icons */

const P = { fill: "none", stroke: "currentColor", "stroke-width": 1.8, "stroke-linecap": "round", "stroke-linejoin": "round" } as const;
export const Icon = {
  today: () => (<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle {...P} cx="12" cy="12" r="8.5" /><circle {...P} cx="12" cy="12" r="4.5" /></svg>),
  settings: () => (<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path {...P} d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle {...P} cx="15" cy="7" r="2" /><circle {...P} cx="9" cy="17" r="2" /></svg>),
  swap: () => (<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path {...P} d="M5 9h13l-3.5-3.5M19 15H6l3.5 3.5" /></svg>),
  recipes: () => (<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path {...P} d="M3.5 11h17a8.5 8.5 0 0 1-17 0Z" /><path {...P} d="M8 7.5c0-1.5 1.5-1.5 1.5-3M12 7.5c0-1.5 1.5-1.5 1.5-3M16 7.5c0-1.5 1.5-1.5 1.5-3" /></svg>),
  pantry: () => (<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path {...P} d="M4 3.5v17M20 3.5v17M4 9h16M4 15h16" /><path {...P} d="M7 9V6.5h3V9M13 15v-3.5h2.5V15M7 15v-2h2.5v2" /></svg>),
  scan: () => (<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path {...P} d="M4 8.5V6a2 2 0 0 1 2-2h2.5M15.5 4H18a2 2 0 0 1 2 2v2.5M20 15.5V18a2 2 0 0 1-2 2h-2.5M8.5 20H6a2 2 0 0 1-2-2v-2.5" /><path {...P} d="M8 9h8M8 12h8M8 15h5" /></svg>),
  saved: () => (<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path {...P} d="M6.5 3.5h11v17l-5.5-4-5.5 4Z" /></svg>),
  shop: () => (<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path {...P} d="M5 7.5h14l-1.2 12.5H6.2Z" /><path {...P} d="M9 10V6.5a3 3 0 0 1 6 0V10" /></svg>),
  close: () => (<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path {...P} d="M6 6l12 12M18 6 6 18" /></svg>),
  minus: () => (<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path {...P} d="M6 12h12" /></svg>),
  plus: () => (<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path {...P} d="M6 12h12M12 6v12" /></svg>),
  search: () => (<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle {...P} cx="10.5" cy="10.5" r="6" /><path {...P} d="m15 15 5 5" /></svg>),
  eye: () => (<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path {...P} d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle {...P} cx="12" cy="12" r="2.8" /></svg>),
  eyeOff: () => (<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path {...P} d="M3 10c2.2 3 5.200 4.500 9 4.500s6.800-1.500 9-4.500M12 14.500V18M6.500 13.200 4.800 16M17.500 13.200l1.700 2.800" /></svg>),
  share: () => (<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path {...P} d="M12 15V3.5M8 7.5l4-4 4 4M6 11H5v9.5h14V11h-1" /></svg>),
};

/* ----------------------------------------------------------- bottom sheet */

export function Sheet(props: { open: boolean; title: string; onClose: () => void; children: ComponentChildren; tall?: boolean; actions?: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  useEffect(() => {
    if (!props.open) return;
    opener.current = document.activeElement;
    // a field marked data-autofocus wins; otherwise the title, so a screen reader starts at the top.
    // Never move focus that is already inside the sheet: it would take typing away mid-word.
    const sheet = ref.current;
    if (sheet && !sheet.contains(document.activeElement)) (sheet.querySelector<HTMLElement>("[data-autofocus]") ?? sheet.querySelector<HTMLElement>("h2"))?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && props.onClose();
    addEventListener("keydown", onKey);
    document.documentElement.classList.add("has-sheet");
    return () => {
      removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("has-sheet");
      (opener.current as HTMLElement | null)?.focus?.();
    };
  }, [props.open]);
  if (!props.open) return null;
  return (
    <div class="sheet-layer">
      <button class="sheet-scrim" aria-label="Close" tabIndex={-1} onClick={props.onClose} />
      <div class={`sheet${props.tall ? " sheet--tall" : ""}`} role="dialog" aria-modal="true" aria-label={props.title} ref={ref}>
        <header class="sheet__head">
          <h2 tabIndex={-1}>{props.title}</h2>
          <button class="icon-btn" onClick={props.onClose} aria-label="Close">
            <Icon.close />
          </button>
        </header>
        <div class="sheet__body">{props.children}</div>
        {props.actions && <footer class="sheet__actions">{props.actions}</footer>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ dock
 * The screen's main actions, held at the bottom above the tab bar. It tells
 * the undo bar its height so the two never overlap.
 */
export function Dock(props: { children: ComponentChildren }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement.style;
    // with large text a pinned dock would eat the screen: let it scroll with the page instead
    const set = () => {
      el.classList.remove("dock--flow");
      const tall = el.offsetHeight > innerHeight * 0.25;
      el.classList.toggle("dock--flow", tall);
      root.setProperty("--dock-h", tall ? "0px" : `${el.offsetHeight}px`);
    };
    set();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(set) : null;
    ro?.observe(el);
    addEventListener("resize", set);
    return () => {
      ro?.disconnect();
      removeEventListener("resize", set);
      root.removeProperty("--dock-h");
    };
  }, []);
  return (
    <div class="dock" ref={ref}>
      {props.children}
    </div>
  );
}

/* -------------------------------------------------------------- undo bar
 * Changes happen at once; this offers the way back for ten seconds, longer
 * while a finger or focus rests on it. Announced politely to VoiceOver.
 */
export function UndoBar() {
  const u = useUndo();
  return (
    <div class="undo-layer" aria-live="polite">
      {u && (
        <div
          key={u.id}
          class="undo"
          onPointerEnter={() => holdUndo(true)}
          onPointerLeave={() => holdUndo(false)}
          onFocusIn={() => holdUndo(true)}
          onFocusOut={() => holdUndo(false)}
        >
          <span class="undo__msg">{u.message}</span>
          <button class="btn btn--small undo__btn" onClick={undoNow}>
            Undo
          </button>
        </div>
      )}
    </div>
  );
}

/* --------------------------------------------- the macro readout (signature)
 * A nutrition-facts panel: heavy rules, the energy figure set huge, then the
 * three macros. With `actual`, each row shows where the serving lands inside
 * the ±tolerance band around the target.
 */
const ROWS: { key: keyof Macros; label: string; short: string }[] = [
  { key: "protein", label: "Protein", short: "Protein" },
  { key: "carbs", label: "Carbohydrate", short: "Carbs" },
  { key: "fat", label: "Fat", short: "Fat" },
];

/** The plate: a ring split by where the energy comes from. It stands in for the calories. */
export function Plate(props: { macros: Macros; large?: boolean }) {
  const p = plateShares(props.macros);
  let at = 0;
  return (
    <svg class={`plate${props.large ? " plate--large" : ""}`} viewBox="0 0 48 48" aria-hidden="true">
      <circle class="plate__rim" cx="24" cy="24" r="23" />
      {ROWS.map(({ key }) => {
        const share = p[key as keyof typeof p];
        const arc = <circle key={key} class={`plate__part plate__part--${key}`} cx="24" cy="24" r="14.5" pathLength={100} stroke-dasharray={`${Math.max(0, share - 2.5)} 100`} stroke-dashoffset={-at - 1.25} />;
        at += share;
        return share > 2.5 ? arc : null;
      })}
    </svg>
  );
}

/**
 * The dish in the colours of its own ingredients, by weight: green beans and
 * salmon do not look like rice and tomato. Every colour is something in the pan.
 */
export function Stack(props: { recipe: Recipe }) {
  const all = props.recipe.ingredients.filter((i) => i.foodId !== "spices" && i.grams > 0);
  const total = all.reduce((a, i) => a + i.grams, 0);
  const parts = all.filter((i) => i.grams / total > 0.015).sort((a, b) => b.grams - a.grams);
  return (
    <span class="stack" aria-hidden="true">
      {parts.map((i) => (
        <span key={i.name} style={{ flexGrow: i.grams, background: `var(--food-${i.foodId ?? "other"}, var(--food-other))` }} />
      ))}
    </span>
  );
}

const PEEK = 4000;

export function Readout(props: { target: Macros; actual?: Macros; tolerance: number; caption: string; onEdit?: () => void; compact?: boolean; slim?: boolean; eaten?: Macros; day?: Macros }) {
  const { target, actual, tolerance } = props;
  const { plate } = useStore();
  const [peek, setPeek] = useState(false);
  useEffect(() => {
    if (!peek) return;
    const t = setTimeout(() => setPeek(false), PEEK);
    return () => clearTimeout(t);
  }, [peek]);
  const main = actual ?? target;
  if (props.compact)
    return (
      <div class={`readout readout--strip${props.slim ? " readout--slim" : ""}${plate ? " is-plate" : ""}`}>
        <button class="readout--button" onClick={props.onEdit} aria-label={`Change your target: ${props.caption}`} />
        <span class="readout__caption">
          <span>{props.caption}</span>
          <span class="readout__edit" aria-hidden="true">Change</span>
        </span>
        <span class={`strip${props.day ? " strip--day" : ""}`}>
          <button class="strip__energy" onClick={() => { update((s) => ({ plate: !s.plate })); haptic(); }} aria-pressed={plate} aria-label={plate ? "Calories hidden. Show them" : `${Math.round(main.kcal)} kcal. Hide calories`}>
            <span class="turn" key={String(plate)}>
              {plate ? <Plate macros={main} /> : (
                <>
                  <span class="readout__kcal num">{Math.round(main.kcal)}</span>
                  <span class="strip__unit"><Icon.eye /><span class="readout__unit">kcal</span></span>
                </>
              )}
            </span>
            {plate && <Icon.eyeOff />}
          </button>
          {ROWS.map((r) => (
            <span class="strip__cell" key={r.key}>
              <span class={`strip__label key key--${r.key}`}>{r.short}</span>
              <span class="strip__grams num">
                {Math.round(main[r.key])}
                <span class="strip__g"> g</span>
              </span>
              {props.eaten && props.day && (
                <span class="strip__bar" role="img" aria-label={`${Math.round(props.eaten[r.key])} of ${Math.round(props.day[r.key])} g eaten`}>
                  <span style={{ transform: `scaleX(${Math.min(1, props.day[r.key] ? props.eaten[r.key] / props.day[r.key] : 0).toFixed(3)})` }} />
                </span>
              )}
            </span>
          ))}
        </span>
      </div>
    );
  const hidden = plate && !peek;
  return (
    <div class={`readout${plate ? " is-plate" : ""}`}>
      <span class="readout__caption">{props.caption}</span>
      {hidden ? (
        <span class="readout__energy readout__energy--plate" key="plate">
          <Plate macros={main} large />
          <span class="readout__verdict">
            <strong>{verdict(fitAgainst(main, target, tolerance))}</strong>
            <button class="link-btn" onClick={() => setPeek(true)}>
              Peek at calories
            </button>
          </span>
        </span>
      ) : (
        <span class="readout__energy" key="kcal">
          <span class="readout__kcal num">{Math.round(main.kcal)}</span>
          <span class="readout__unit">kcal</span>
          {actual && <Delta actual={actual.kcal} target={target.kcal} tolerance={tolerance} unit="kcal" />}
        </span>
      )}
      <span class="readout__rows">
        {ROWS.map((r) => (
          <span class="readout__row" key={r.key}>
            <span class={`readout__label key key--${r.key}`}>{r.label}</span>
            <span class="readout__grams num">
              {Math.round(main[r.key])}
              <span class="readout__g"> g</span>
            </span>
            <Band actual={main[r.key]} target={target[r.key]} tolerance={tolerance} />
          </span>
        ))}
      </span>
    </div>
  );
}

export function pct(actual: number, target: number) {
  return target > 0 ? ((actual - target) / target) * 100 : 0;
}

export function Delta(props: { actual: number; target: number; tolerance: number; unit: string }) {
  const d = pct(props.actual, props.target);
  const inside = Math.abs(d) <= props.tolerance;
  const sign = d > 0.5 ? "+" : d < -0.5 ? "−" : "±";
  return (
    <span class={`delta num${inside ? "" : " delta--out"}`}>
      {sign}
      {Math.abs(Math.round(d))}%<span class="visually-hidden"> against a target of {Math.round(props.target)} {props.unit}</span>
    </span>
  );
}

/** A track spanning target ±2×tolerance, the tolerance band shaded, a tick where the serving lands. */
function Band(props: { actual: number; target: number; tolerance: number }) {
  const span = props.tolerance * 2.5;
  const d = Math.max(-span, Math.min(span, pct(props.actual, props.target)));
  const pos = 50 + (d / span) * 50;
  const band = (props.tolerance / span) * 50;
  return (
    <span class="band">
      <span class="band__track" aria-hidden="true">
        <span class="band__ok" style={{ left: `${50 - band}%`, right: `${50 - band}%` }} />
        <span class="band__mark" style={{ left: `${pos}%` }} />
      </span>
      <Delta actual={props.actual} target={props.target} tolerance={props.tolerance} unit="g" />
    </span>
  );
}

/* ---------------------------------------------------------------- stepper */

export function Stepper(props: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; format?: (v: number) => string }) {
  const step = props.step ?? 1;
  return (
    <div class="stepper" role="group" aria-label={props.label}>
      <button class="stepper__btn" onClick={() => props.onChange(Math.max(props.min, props.value - step))} disabled={props.value <= props.min} aria-label={`Fewer: ${props.label}`}>
        <Icon.minus />
      </button>
      <output class="stepper__value num" aria-live="polite">
        {props.format ? props.format(props.value) : props.value}
      </output>
      <button class="stepper__btn" onClick={() => props.onChange(Math.min(props.max, props.value + step))} disabled={props.value >= props.max} aria-label={`More: ${props.label}`}>
        <Icon.plus />
      </button>
    </div>
  );
}

export function Toggle(props: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label class="toggle">
      <span class="toggle__text">
        <span>{props.label}</span>
        {props.hint && <span class="toggle__hint">{props.hint}</span>}
      </span>
      <input type="checkbox" role="switch" checked={props.checked} onChange={(e) => props.onChange((e.target as HTMLInputElement).checked)} />
      <span class="toggle__track" aria-hidden="true" />
    </label>
  );
}

export const grams = (g: number) => (g >= 1000 ? `${+(g / 1000).toFixed(2)} kg` : `${Math.round(g)} g`);
