import { go } from "../nav";
import { useState } from "preact/hooks";
import { perMealTarget } from "../../shared/macros";
import { addToPantry, applyUndo } from "../../shared/pantry";
import { bought, buyAmount, listText, typedLine, type ShopItem } from "../../shared/shopping";
import { haptic } from "../haptic";
import { getState, update, useStore } from "../store";
import { Icon } from "../ui";
import { offerUndo } from "../undo";
import { RecipeLabel } from "./Recipes";
import { minesFor } from "../../shared/mine";
import { writeMine } from "./MineSheet";
import { RecipeSheet } from "./RecipeSheet";

export function SavedScreen() {
  const s = useStore();
  const [openId, setOpenId] = useState<string | null>(null);
  const mine = minesFor(s.mine, { inventory: s.inventory, staples: s.staples, spices: s.spices, target: perMealTarget(s.targets), tolerance: s.targets.tolerance });
  const open = [...mine, ...s.saved].find((r) => r.id === openId) ?? null;
  return (
    <section class="screen" aria-labelledby="saved-h">
      <header class="screen__head">
        <h1 id="saved-h">Saved</h1>
        <button class="btn btn--quiet btn--small" onClick={() => writeMine()}>
          <Icon.plus /> {s.draft ? "Finish yours" : "Add yours"}
        </button>
      </header>
      {mine.length > 0 && (
        <>
          <h2 class="list-head">
            <span>Yours</span>
            <span class="list-head__count num">{mine.length}</span>
          </h2>
          <ul class="labels" role="list">
            {mine.map((r) => (
              <RecipeLabel key={r.id} recipe={r} tolerance={s.targets.tolerance} onOpen={() => setOpenId(r.id)} />
            ))}
          </ul>
          {s.saved.length > 0 && (
            <h2 class="list-head">
              <span>Saved from the library</span>
              <span class="list-head__count num">{s.saved.length}</span>
            </h2>
          )}
        </>
      )}
      {s.saved.length === 0 && mine.length > 0 ? null : s.saved.length === 0 ? (
        <div class="empty">
          <h2>No saved recipes</h2>
          <p>Open a recipe and tap Save to keep it here, or write down one of your own.</p>
          <a class="btn btn--quiet" href="#recipes" onClick={go("recipes")}>
            Browse recipes
          </a>
        </div>
      ) : (
        <ul class="labels" role="list">
          {s.saved.map((r) => (
            <RecipeLabel key={r.id} recipe={r} tolerance={s.targets.tolerance} onOpen={() => setOpenId(r.id)} />
          ))}
        </ul>
      )}
      <RecipeSheet recipe={open} target={perMealTarget(s.targets)} tolerance={s.targets.tolerance} onClose={() => setOpenId(null)} />
    </section>
  );
}

export function ShopScreen() {
  const s = useStore();
  const [draft, setDraft] = useState("");
  const [shared, setShared] = useState<string | null>(null);
  const open = s.shopping.filter((i) => !i.done);
  const done = s.shopping.filter((i) => i.done);

  async function share() {
    const text = listText(s.shopping);
    try {
      if (navigator.share) {
        await navigator.share({ title: "Shopping list", text });
        setShared(null);
      } else {
        await navigator.clipboard.writeText(text);
        setShared("Copied the list. Paste it anywhere.");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setShared("Could not share. Select the list and copy it instead.");
    }
  }

  function add(e: Event) {
    e.preventDefault();
    const name = draft.trim();
    if (!name) return;
    update((st) => ({ shopping: [...st.shopping, typedLine(name)] }));
    setDraft("");
  }

  const toggle = (id: string) => update((st) => ({ shopping: st.shopping.map((i) => (i.id === id ? { ...i, done: !i.done } : i)) }));

  /** Home from the shop: ticked food goes in the pantry, ticked spices on the rack. */
  function unpack() {
    const before = getState();
    const { items, spices } = bought(done);
    const { inventory, undo } = addToPantry(before.inventory, items);
    update((st) => ({ inventory, spices: [...new Set([...st.spices, ...spices])], shopping: st.shopping.filter((i) => !i.done) }));
    const n = items.length + spices.length;
    offerUndo(`Put ${n} ${n === 1 ? "item" : "items"} in the pantry`, () =>
      update((st) => ({ inventory: applyUndo(st.inventory, undo), spices: before.spices, shopping: [...st.shopping, ...done] })),
    );
    haptic();
  }
  const known = done.some((i) => i.foodId);

  return (
    <section class="screen" aria-labelledby="shop-h">
      <header class="screen__head">
        <h1 id="shop-h">Shopping</h1>
        <button class="btn btn--quiet btn--small" onClick={share} disabled={open.length === 0}>
          <Icon.share /> Share
        </button>
      </header>
      {shared && <p class="note" role="status">{shared}</p>}
      <form class="add-row" onSubmit={add}>
        <label class="visually-hidden" for="shop-add">
          Add to the list
        </label>
        <input id="shop-add" class="input" value={draft} onInput={(e) => setDraft((e.target as HTMLInputElement).value)} placeholder="Add an item" autoComplete="off" enterKeyHint="done" />
        <button class="btn btn--quiet" type="submit" disabled={!draft.trim()}>
          Add
        </button>
      </form>
      {s.shopping.length === 0 && (
        <div class="empty">
          <h2>Nothing to buy</h2>
          <p>Recipes that need extras can add them here. You can also type items above.</p>
        </div>
      )}
      <ul class="rows" role="list">
        {open.map((i) => (
          <li key={i.id} class="row">
            <label class="row__hit row__hit--check">
              <input type="checkbox" checked={false} onChange={() => toggle(i.id)} />
              <span class="row__main">
                <span class="row__name">{i.name}</span>
                {forWhat(i) && <span class="row__sub">{forWhat(i)}</span>}
              </span>
              {buyAmount(i) && <span class="row__qty">{buyAmount(i)}</span>}
            </label>
          </li>
        ))}
      </ul>
      {done.length > 0 && (
        <>
          <h2 class="list-head">
            <span>In the basket</span>
            <button class="link-btn" onClick={() => update((st) => ({ shopping: st.shopping.filter((i) => !i.done) }))}>
              Clear
            </button>
          </h2>
          <ul class="rows rows--done" role="list">
            {done.map((i) => (
              <li key={i.id} class="row">
                <label class="row__hit row__hit--check">
                  <input type="checkbox" checked onChange={() => toggle(i.id)} />
                  <span class="row__main">
                    <span class="row__name">{i.name}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {known && (
            <button class="btn btn--primary btn--wide" onClick={unpack}>
              Put in the pantry
            </button>
          )}
        </>
      )}
    </section>
  );
}

const forWhat = (i: ShopItem) => (i.recipes?.length ? `For ${i.recipes.join(" and ")}` : i.note);
