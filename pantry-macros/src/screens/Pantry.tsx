import { go } from "../nav";
import { useState } from "preact/hooks";
import { FOOD_BY_ID, FOODS, matchFood, sourceLabel } from "../../shared/foods";
import { remember } from "../learned";
import { freshNote, isSoon, shelves } from "../../shared/fresh";
import { describeQty } from "../../shared/receipt";
import { SPICES } from "../../shared/spices";
import type { InventoryItem, Unit } from "../../shared/types";
import { getState, uid, update, useStore } from "../store";
import { Dock, Sheet, Toggle } from "../ui";
import { offerUndo } from "../undo";
import { pickOut, putBack } from "../../shared/select";
import { SelectTools, useSelecting } from "../select";
import { haptic } from "../haptic";

export function PantryScreen() {
  const s = useStore();
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const check = s.inventory.filter((i) => i.uncertain);
  const now = Date.now();
  const sure = s.inventory.filter((i) => !i.uncertain);
  const soon = sure.filter((i) => isSoon(i, now));
  const groups = [{ label: "Use first", items: soon }, ...shelves(sure.filter((i) => !soon.includes(i)))].filter((g) => g.items.length);
  const sel = useSelecting(s.inventory);
  const many = `${sel.ids.size} ${sel.ids.size === 1 ? "item" : "items"}`;
  const row = (i: InventoryItem, fresh?: string | null) => <ItemRow key={i.id} item={i} fresh={fresh} onEdit={() => setEditing(i)} picked={sel.on ? sel.ids.has(i.id) : undefined} onPick={() => sel.toggle(i.id)} />;

  function removePicked() {
    const { left, gone } = pickOut(getState().inventory, sel.ids);
    update(() => ({ inventory: left }));
    offerUndo(`Removed ${many}`, () => update((st) => ({ inventory: putBack(st.inventory, gone) })));
    haptic();
    sel.stop();
  }
  function freezePicked() {
    const was = getState().inventory.filter((i) => sel.ids.has(i.id) && !i.frozen).map((i) => i.id);
    const set = (frozen: true | undefined) => update((st) => ({ inventory: st.inventory.map((i) => (was.includes(i.id) ? { ...i, frozen } : i)) }));
    set(true);
    offerUndo(`Moved ${many} to the freezer`, () => set(undefined));
    haptic();
    sel.stop();
  }
  const stapleFoods = FOODS.filter((f) => f.id !== "spices" && (f.role === "fat" || f.role === "flavour"));

  return (
    <section class="screen screen--dock" aria-labelledby="pantry-h">
      <header class="screen__head">
        <h1 id="pantry-h">Pantry</h1>
        <div class="screen__tools">
          <SelectTools sel={sel} count={s.inventory.length} />
        </div>
      </header>

      {s.inventory.length === 0 && (
        <div class="empty">
          <h2>Your pantry is empty</h2>
          <p>Scan a receipt, type a list, or add items one at a time.</p>
          <a class="btn btn--primary" href="#scan" onClick={go("scan")}>
            Scan food
          </a>
        </div>
      )}

      {check.length > 0 && (
        <>
          <h2 class="list-head">
            <span>Check these</span>
            <span class="list-head__count num">{check.length}</span>
          </h2>
          <ul class="rows" role="list">
            {check.map((i) => row(i))}
          </ul>
        </>
      )}
      {groups.map((g) => (
        <section key={g.label} class="block" aria-label={g.label}>
          <h2 class="list-head">
            <span>{g.label}</span>
            <span class="list-head__count num">{g.items.length}</span>
          </h2>
          <ul class="rows" role="list">
            {g.items.map((i) => row(i, freshNote(i, now)))}
          </ul>
        </section>
      ))}

      <details class="drawer">
      <summary>
        <span>Spice rack</span>
        <span class="list-head__count num">{s.spices.length} of {SPICES.length}</span>
      </summary>
      <p class="note">Tap the jars you own. Recipes stick to these, and tell you when one is worth buying.</p>
      <div class="chips chips--wrap" role="group" aria-label="Spice rack">
        {SPICES.map((x) => {
          const on = s.spices.includes(x.id);
          return (
            <button key={x.id} class="chip" aria-pressed={on} onClick={() => update((st) => ({ spices: on ? st.spices.filter((y) => y !== x.id) : [...st.spices, x.id] }))}>
              {x.name}
            </button>
          );
        })}
      </div>

      </details>
      <details class="drawer">
      <summary>
        <span>Always in the cupboard</span>
        <span class="list-head__count num">{stapleFoods.filter((f) => s.staples.includes(f.id)).length} of {stapleFoods.length}</span>
      </summary>
      <p class="note">Recipes may use these without them being on a receipt.</p>
      <div class="chips chips--wrap" role="group" aria-label="Always in the cupboard">
        {stapleFoods.map((f) => {
          const on = s.staples.includes(f.id);
          return (
            <button key={f.id} class="chip" aria-pressed={on} onClick={() => update((st) => ({ staples: on ? st.staples.filter((x) => x !== f.id) : [...st.staples, f.id] }))}>
              {f.name}
            </button>
          );
        })}
      </div>
      </details>

      <Dock>
        {sel.on ? (
          <div class="dock__row">
            <button class="btn btn--quiet" disabled={!sel.ids.size} onClick={freezePicked}>
              Freeze{sel.ids.size ? ` ${sel.ids.size}` : ""}
            </button>
            <button class="btn btn--primary" disabled={!sel.ids.size} onClick={removePicked}>
              Remove{sel.ids.size ? ` ${sel.ids.size}` : ""}
            </button>
          </div>
        ) : <button class="btn btn--quiet btn--wide" onClick={() => setEditing({ id: "", foodId: null, name: "", quantity: null, unit: "g", grams: null, uncertain: false, source: "manual" })}>
          Add an item
        </button>}
      </Dock>

      <EditSheet item={editing} onClose={() => setEditing(null)} />
    </section>
  );
}

/** A row opens the item; while selecting (`picked` is set) it ticks it instead. */
function ItemRow(props: { item: InventoryItem; fresh?: string | null; onEdit: () => void; picked?: boolean; onPick: () => void }) {
  const i = props.item;
  const body = <ItemBody item={i} fresh={props.fresh} />;
  return (
    <li class={`row${i.uncertain ? " row--check" : ""}`}>
      {props.picked == null ? (
        <button class="row__hit" onClick={props.onEdit}>
          {body}
        </button>
      ) : (
        <label class="row__hit row__hit--check">
          <input type="checkbox" checked={props.picked} onChange={props.onPick} />
          {body}
        </label>
      )}
    </li>
  );
}

function ItemBody(props: { item: InventoryItem; fresh?: string | null }) {
  const i = props.item;
  return (
    <>
        <span class="row__main">
          <span class="row__name">
            <span class="dot-food" style={{ background: `var(--food-${i.foodId ?? "other"}, var(--food-other))` }} aria-hidden="true" />
            {i.name}
          </span>
          {(props.fresh || i.frozen) && <span class="row__sub">{props.fresh ?? "In the freezer"}</span>}
          {i.uncertain && i.reason && <span class="row__reason">{i.reason}</span>}
          {!i.uncertain && i.note && <span class="row__sub">{i.note}</span>}
          {i.raw && i.uncertain && <span class="row__raw">{i.raw.replace(/\s+/g, " ")}</span>}
        </span>
        <span class="row__qty">{describeQty(i)}</span>
    </>
  );
}

/**
 * Edit one item. In Pantry it saves into the inventory; the Check card on
 * Scan passes its own save and remove. Either way a receipt line you name is
 * remembered, so it reads right next time.
 */
export function EditSheet(props: {
  item: InventoryItem | null;
  onClose: () => void;
  onSave?: (next: InventoryItem) => void;
  onRemove?: () => void;
  removeLabel?: string;
  saveLabel?: string;
}) {
  const it = props.item;
  const [name, setName] = useState("");
  const [qty, setQty] = useState("");
  const [unit, setUnit] = useState<Unit>("g");
  const [frozen, setFrozen] = useState(false);
  const [last, setLast] = useState<string | null>(null);
  if (it && last !== (it.id || "new")) {
    setLast(it.id || "new");
    setName(it.name);
    setQty(it.quantity == null ? "" : String(it.quantity));
    setUnit(it.unit ?? "g");
    setFrozen(!!it.frozen);
  }
  if (!it && last !== null) setLast(null);
  if (!it) return null;

  const hit = matchFood(name);
  function save() {
    const q = qty.trim() === "" ? null : Number(qty);
    const food = hit?.food;
    const g = q == null ? null : unit === "each" ? (food?.unitGrams ? q * food.unitGrams : null) : q;
    const next: InventoryItem = { ...it!, id: it!.id || uid(), name: name.trim() || it!.name, foodId: food?.id ?? null, quantity: q, unit, grams: g, uncertain: false, reason: undefined, addedAt: it!.frozen && !frozen ? Date.now() : it!.addedAt ?? Date.now(), frozen: frozen || undefined };
    if (props.onSave) props.onSave(next);
    else update((s) => ({ inventory: it!.id ? s.inventory.map((x) => (x.id === it!.id ? next : x)) : [...s.inventory, next] }));
    // a receipt line you named or confirmed is read the same way next time
    if (it!.raw && it!.source === "receipt" && food && (food.id !== it!.foodId || it!.uncertain || props.onSave)) remember(it!.raw, food.id);
    props.onClose();
  }
  function remove() {
    if (props.onRemove) props.onRemove();
    else {
      const gone = it!;
      const at = getState().inventory.findIndex((x) => x.id === gone.id);
      update((s) => ({ inventory: s.inventory.filter((x) => x.id !== gone.id) }));
      offerUndo(`Removed ${gone.name}`, () => update((s) => ({ inventory: [...s.inventory.slice(0, at), gone, ...s.inventory.slice(at)] })));
    }
    props.onClose();
  }

  return (
    <Sheet
      open
      title={it.id ? "Edit item" : "Add item"}
      onClose={props.onClose}
      actions={
        <>
          {it.id && (
            <button class="btn btn--quiet" onClick={remove}>
              {props.removeLabel ?? "Remove"}
            </button>
          )}
          <button class="btn btn--primary btn--grow" onClick={save} disabled={!name.trim()}>
            {props.saveLabel ?? (it.uncertain ? "Looks right" : "Save")}
          </button>
        </>
      }
    >
      {it.raw && <p class="raw">From: {it.raw.replace(/\s+/g, " ")}</p>}
      <label class="field">
        <span class="field__label">Name</span>
        <input class="input" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} autoComplete="off" data-autofocus />
      </label>
      <p class="note" aria-live="polite">
        {hit ? `Nutrition estimate from ${sourceLabel(hit.food)}.` : it.nutritionSource ? `Nutrition from ${it.nutritionSource}.` : "Not in the nutrition table yet, so recipes will not use it. Try a plainer name, such as “chicken thighs”."}
      </p>
      <div class="field-row">
        <label class="field">
          <span class="field__label">Amount</span>
          <input class="input num" type="number" inputMode="decimal" min={0} value={qty} onInput={(e) => setQty((e.target as HTMLInputElement).value)} />
        </label>
        <fieldset class="seg seg--compact">
          <legend>Unit</legend>
          {(["g", "ml", "each"] as Unit[]).map((u) => (
            <span key={u}>
              <input type="radio" name="unit" id={`unit-${u}`} checked={unit === u} onChange={() => setUnit(u)} />
              <label for={`unit-${u}`}>{u}</label>
            </span>
          ))}
        </fieldset>
      </div>
      <Toggle label="In the freezer" hint="Keeps, and recipes remind you to defrost it" checked={frozen} onChange={setFrozen} />
      {unit === "each" && hit?.food.unitGrams && <p class="note">One {hit.food.unitName} counts as about {hit.food.unitGrams} g.</p>}
    </Sheet>
  );
}

export { FOOD_BY_ID };
