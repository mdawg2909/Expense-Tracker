import { go } from "../nav";
import { useState } from "preact/hooks";
import { perMealTarget } from "../../shared/macros";
import { uid, update, useStore } from "../store";
import { Icon } from "../ui";
import { RecipeLabel } from "./Recipes";
import { RecipeSheet } from "./RecipeSheet";

export function SavedScreen() {
  const s = useStore();
  const [openId, setOpenId] = useState<string | null>(null);
  const open = s.saved.find((r) => r.id === openId) ?? null;
  return (
    <section class="screen" aria-labelledby="saved-h">
      <header class="screen__head">
        <h1 id="saved-h">Saved</h1>
      </header>
      {s.saved.length === 0 ? (
        <div class="empty">
          <h2>No saved recipes</h2>
          <p>Open a recipe and tap Save to keep it here, with its weights and macros.</p>
          {s.inventory.length ? (
            <a class="btn btn--quiet" href="#recipes" onClick={go("recipes")}>
              Browse recipes
            </a>
          ) : (
            <>
              <p>Recipes come from the food in your pantry, so add some first.</p>
              <a class="btn btn--quiet" href="#scan" onClick={go("scan")}>
                Add food
              </a>
            </>
          )}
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
    const text = open.map((i) => `- ${i.name}`).join("\n");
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
    update((st) => ({ shopping: [...st.shopping, { id: uid(), name, done: false }] }));
    setDraft("");
  }

  const toggle = (id: string) => update((st) => ({ shopping: st.shopping.map((i) => (i.id === id ? { ...i, done: !i.done } : i)) }));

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
                {i.note && <span class="row__raw">{i.note}</span>}
              </span>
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
        </>
      )}
    </section>
  );
}
