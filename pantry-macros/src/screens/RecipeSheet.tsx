import { ingredientRows } from "../../shared/kitchen";
import { takeOut } from "../../shared/pantry";
import { addLines, type ShopLine } from "../../shared/shopping";
import { haptic } from "../haptic";
import { offerUndo } from "../undo";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Macros } from "../../shared/foods";
import type { Recipe } from "../../shared/types";
import { getState, update, useStore } from "../store";
import { writeMine } from "./MineSheet";
import { Icon, Readout, Sheet, Stepper } from "../ui";

export function RecipeSheet(props: { recipe: Recipe | null; target: Macros; tolerance: number; onClose: () => void }) {
  const s = useStore();
  const [servings, setServings] = useState(1);
  const [cooking, setCooking] = useState(false);
  const r = props.recipe;
  useEffect(() => setServings(1), [r?.id]);
  if (!r) return null;
  const own = s.mine.find((m) => m.id === r.id);

  const saved = s.saved.some((x) => x.id === r.id);
  const total = (k: keyof Macros) => r.perServing[k] * servings;
  const toBuy = r.extras.filter((name) => !s.shopping.some((i) => i.name.toLowerCase() === name.toLowerCase() && !i.done));

  function addToList() {
    const lines: ShopLine[] = [
      ...r!.ingredients.filter((i) => i.extra && i.foodId !== "spices").map((i) => ({ foodId: i.foodId, name: i.name, grams: i.grams * servings, recipe: r!.title })),
      ...(r!.spices ?? []).filter((x) => x.buy).map((x) => ({ foodId: "spices", spice: x.id, name: x.name, grams: 0, recipe: r!.title })),
    ].filter((l) => toBuy.includes(l.name));
    const before = getState().shopping;
    update((st) => ({ shopping: addLines(st.shopping, lines) }));
    offerUndo(`Added ${lines.length} ${lines.length === 1 ? "item" : "items"} to Shopping`, () => update(() => ({ shopping: before })));
    haptic();
  }

  /** Cooked: what it used comes off the pantry. */
  function finish() {
    const before = getState().inventory;
    update((st) => ({ inventory: takeOut(st.inventory, r!, servings) }));
    setCooking(false);
    props.onClose();
    offerUndo("Took what you cooked off the pantry", () => update(() => ({ inventory: before })));
    haptic();
  }
  const owned = r.ingredients.some((i) => i.foodId && s.inventory.some((x) => x.foodId === i.foodId && x.grams != null));

  return (
    <>
      <Sheet
        open={!cooking}
        title={r.title}
        onClose={props.onClose}
        tall
        actions={
          <>
            {own ? (
              <button class="btn btn--quiet" onClick={() => { props.onClose(); writeMine(own); }}>
                Edit
              </button>
            ) : <button class="btn btn--quiet" onClick={() => update((st) => ({ saved: saved ? st.saved.filter((x) => x.id !== r.id) : [r, ...st.saved] }))} aria-pressed={saved}>
              {saved ? "Saved" : "Save"}
            </button>}
            <button class="btn btn--primary btn--grow" onClick={() => setCooking(true)}>
              Start cooking
            </button>
          </>
        }
      >
        <p class="sheet__lead">{r.summary}</p>
        <Readout target={props.target} actual={r.perServing} tolerance={props.tolerance} caption="Per serving, against your target" />

        <div class="row-field">
          <span>Servings</span>
          <Stepper label="Servings" value={servings} min={1} max={8} onChange={setServings} />
        </div>
        {servings > 1 && (
          <p class="note num">
            All {servings} servings: {!s.plate && `${Math.round(total("kcal"))} kcal, `}{Math.round(total("protein"))} g protein, {Math.round(total("carbs"))} g carbs, {Math.round(total("fat"))} g fat.
          </p>
        )}

        {r.uncounted && <p class="alert">The numbers leave out {r.uncounted.join(", ").toLowerCase()}. Edit the recipe to add an amount, or a food the app knows.</p>}

        <h3 class="sub">Ingredients</h3>
        <ul class="ingredients" role="list">
          {ingredientRows(r, servings).map((i) => (
            <li key={i.name}>
              <span class="ingredients__qty">{i.amount}</span>
              <span class="ingredients__name">
                {i.name}
                {(i.also || i.cooked) && <span class="ingredients__also num">{[i.also && `about ${i.also}`, i.cooked].filter(Boolean).join(", ")}</span>}
              </span>
              {i.tag && <span class={`tag${i.tag === "Buy" ? " tag--buy" : ""}`}>{i.tag}</span>}
            </li>
          ))}
        </ul>
        {toBuy.length > 0 && (
          <button class="btn btn--quiet btn--wide" onClick={addToList}>
            Add {toBuy.length === 1 ? toBuy[0].toLowerCase() : `${toBuy.length} items`} to the shopping list
          </button>
        )}

        <h3 class="sub">Method</h3>
        <ol class="method">
          {r.steps.map((st, n) => (
            <li key={n}>
              {st.text}
              {st.minutes && <span class="method__time"> {st.minutes} min</span>}
            </li>
          ))}
        </ol>
        <details class="sources">
          <summary>Where the numbers come from</summary>
          <p>Estimates per 100 g from the UK food tables (CoFID 2021) or US FoodData Central, scaled to each weight. Weights are raw; the cooked weight is worked out from the same tables, so you can weigh food after cooking.</p>
          <ul role="list">
            {r.ingredients.map((i) => (
              <li key={i.name}>
                <strong>{i.name}</strong> {i.nutritionSource}
              </li>
            ))}
          </ul>
        </details>
      </Sheet>
      {cooking && <CookMode recipe={r} servings={servings} onClose={() => setCooking(false)} onFinish={owned ? finish : undefined} />}
    </>
  );
}

/* ------------------------------------------------------------- cook mode */

type WakeLockSentinelLike = { release: () => Promise<void> };

function useWakeLock() {
  const [state, setState] = useState<"on" | "unsupported" | "denied">("on");
  useEffect(() => {
    let lock: WakeLockSentinelLike | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<WakeLockSentinelLike> } };
    if (!nav.wakeLock) {
      setState("unsupported");
      return;
    }
    const acquire = () =>
      nav.wakeLock!.request("screen").then(
        (l) => {
          lock = l;
          setState("on");
        },
        () => setState("denied"),
      );
    void acquire();
    // iOS drops the lock when the app is hidden; take it back on return
    const onVis = () => document.visibilityState === "visible" && void acquire();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      void lock?.release();
    };
  }, []);
  return state;
}

function CookMode(props: { recipe: Recipe; servings: number; onClose: () => void; onFinish?: () => void }) {
  const wake = useWakeLock();
  const [ends, setEnds] = useState<Record<number, number>>({});
  const [now, setNow] = useState(Date.now());
  const [done, setDone] = useState<Record<number, boolean>>({});
  const audio = useRef<AudioContext | null>(null);
  const rung = useRef<Set<number>>(new Set());
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>("h2")?.focus();
    const t = setInterval(() => setNow(Date.now()), 500);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && props.onClose();
    addEventListener("keydown", onKey);
    return () => {
      clearInterval(t);
      removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    for (const [k, end] of Object.entries(ends)) {
      const n = Number(k);
      if (end <= now && !rung.current.has(n)) {
        rung.current.add(n);
        ring();
      }
    }
  }, [now, ends]);

  function ring() {
    navigator.vibrate?.([300, 150, 300]);
    const ctx = audio.current;
    if (!ctx) return;
    [0, 0.35, 0.7].forEach((at) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.25, ctx.currentTime + at);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + 0.3);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + at);
      o.stop(ctx.currentTime + at + 0.3);
    });
  }

  function toggleTimer(n: number, minutes: number) {
    audio.current ??= new AudioContext(); // created inside a tap so iOS lets it sound
    rung.current.delete(n);
    setEnds((e) => {
      const next = { ...e };
      if (next[n]) delete next[n];
      else next[n] = Date.now() + minutes * 60_000;
      return next;
    });
  }

  const r = props.recipe;
  return (
    <div class="cook" role="dialog" aria-modal="true" aria-label={`Cooking ${r.title}`} ref={ref}>
      <header class="cook__head">
        <h2 tabIndex={-1}>{r.title}</h2>
        <button class="icon-btn" onClick={props.onClose} aria-label="Leave cook mode">
          <Icon.close />
        </button>
      </header>
      <p class="cook__wake" role="status">
        {wake === "on" ? "The screen stays on while this is open." : wake === "denied" ? "The screen could not be kept on. Tap here now and then, or turn off Auto-Lock while you cook." : "This browser cannot keep the screen on. Set Auto-Lock to Never in Settings while you cook."}
      </p>
      <ul class="cook__ingredients" role="list">
        {ingredientRows(r, props.servings).map((i) => (
          <li key={i.name}>
            <span class="ingredients__qty">{i.amount}</span> {i.name}
            {i.also && <span class="ingredients__also num">about {i.also}</span>}
          </li>
        ))}
      </ul>
      <ol class="cook__steps">
        {r.steps.map((st, n) => {
          const end = ends[n];
          const left = end ? Math.max(0, Math.round((end - now) / 1000)) : null;
          return (
            <li key={n} class={done[n] ? "is-done" : ""}>
              <label class="cook__step">
                <input type="checkbox" checked={!!done[n]} onChange={() => setDone((d) => ({ ...d, [n]: !d[n] }))} />
                <span>{st.text}</span>
              </label>
              {st.minutes && (
                <button class={`timer${left === 0 ? " timer--done" : ""}`} onClick={() => toggleTimer(n, st.minutes!)} aria-label={end ? `Stop the ${st.minutes} minute timer` : `Start a ${st.minutes} minute timer`}>
                  <span class="timer__clock">{left == null ? `${st.minutes}:00` : left === 0 ? "Done" : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}</span>
                  <span>{end ? (left === 0 ? "Reset" : "Stop") : "Start timer"}</span>
                </button>
              )}
            </li>
          );
        })}
      </ol>
      <div class="cook__end">
        {props.onFinish ? (
          <>
            <p class="note">Finished? The food this used comes off your pantry, so the next recipes only count what is left.</p>
            <button class="btn btn--primary btn--wide" onClick={props.onFinish}>
              Done, update my pantry
            </button>
          </>
        ) : (
          <button class="btn btn--primary btn--wide" onClick={props.onClose}>
            Done
          </button>
        )}
      </div>
    </div>
  );
}

export { Icon };
