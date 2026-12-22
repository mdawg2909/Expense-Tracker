import { go } from "../nav";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { perMealTarget } from "../../shared/macros";
import { findRecipes, WHENS, type When } from "../../shared/kitchen";
import { cuisineLabel, cuisinesOf, rank, suggestRecipes } from "../../shared/recipes";
import type { Recipe } from "../../shared/types";
import { ApiFailure, moreRecipes } from "../api";
import { serverHasAi } from "../scanFlow";
import { update, useStore } from "../store";
import { Delta, Toggle } from "../ui";
import { RecipeSheet } from "./RecipeSheet";
import { TargetsSheet, TargetsReadout } from "./Targets";

const PER_CUISINE = 4;
const NEAR = 10;

export function RecipesScreen() {
  const s = useStore();
  const target = perMealTarget(s.targets);
  const [extra, setExtra] = useState<Recipe[]>([]);
  const [asking, setAsking] = useState<"idle" | "loading" | { message: string; fix: string }>("idle");
  const [openId, setOpenId] = useState<string | null>(null);
  const [targetsOpen, setTargetsOpen] = useState(false);
  const [view, setView] = useState<"pantry" | "all">(s.inventory.length ? "pantry" : "all");
  const browsing = view === "all" || s.inventory.length === 0;
  // food just arrived in an empty pantry: show what it makes
  const had = useRef(s.inventory.length);
  useEffect(() => {
    if (had.current === 0 && s.inventory.length > 0) setView("pantry");
    had.current = s.inventory.length;
  }, [s.inventory.length]);
  const [ai, setAi] = useState(false); // "Suggest more ideas" needs an AI on the server
  useEffect(() => void serverHasAi().then(setAi), []);

  const local = useMemo(
    () => suggestRecipes({ inventory: s.inventory, staples: s.staples, spices: s.spices, target, tolerance: s.targets.tolerance, allowExtras: browsing || s.allowExtras, browse: browsing }),
    [s.inventory, s.staples, s.spices, s.targets, s.allowExtras, browsing],
  );
  const pool = useMemo(() => {
    const titles = new Set(extra.map((r) => r.title.toLowerCase()));
    if (browsing) return local; // already ordered: fewest things to buy first
    return rank([...extra, ...local.filter((r) => !titles.has(r.title.toLowerCase()))]);
  }, [local, extra, browsing]);
  const [query, setQuery] = useState("");
  const [when, setWhen] = useState<When>("any");
  const recipes = useMemo(() => findRecipes(pool, query, when), [pool, query, when]);
  const [nearAll, setNearAll] = useState(false);
  const [cuisine, setCuisine] = useState<string | null>(null);
  const groups = useMemo(() => cuisinesOf(recipes), [recipes]);
  const pick = cuisine && groups.some((g) => g.cuisine === cuisine) ? cuisine : null;
  const inPick = (r: Recipe) => !pick || cuisineLabel(r.cuisine) === pick;
  const filtered = query.trim() !== "" || when !== "any";
  const onTarget = recipes.filter((r) => r.fit.within && inPick(r));
  const near = recipes.filter((r) => !r.fit.within && inPick(r));
  const label = (r: Recipe) => <RecipeLabel key={r.id} recipe={r} tolerance={s.targets.tolerance} onOpen={() => setOpenId(r.id)} />;
  const open = pool.find((r) => r.id === openId) ?? s.saved.find((r) => r.id === openId) ?? null;

  async function askMore() {
    setAsking("loading");
    try {
      const res = await moreRecipes({ inventory: s.inventory, staples: s.staples, target, tolerance: s.targets.tolerance, allowExtras: s.allowExtras });
      setExtra(res.recipes.filter((r) => r.origin === "llm"));
      setAsking(res.warning ? { message: res.warning, fix: "Showing the recipes worked out on your phone." } : "idle");
    } catch (e) {
      const err = e instanceof ApiFailure ? e : new ApiFailure("x", "Could not get more ideas.", "Try again in a minute.");
      setAsking({ message: err.message, fix: err.fix });
    }
  }

  return (
    <section class="screen" aria-labelledby="recipes-h">
      <header class="screen__head">
        <h1 id="recipes-h">Recipes</h1>
      </header>

      <TargetsReadout onEdit={() => setTargetsOpen(true)} />

      <div class="chips" role="group" aria-label="Which recipes">
        <button class="chip" aria-pressed={!browsing} disabled={s.inventory.length === 0} onClick={() => setView("pantry")}>
          From your pantry
        </button>
        <button class="chip" aria-pressed={browsing} onClick={() => setView("all")}>
          All recipes
        </button>
      </div>

      <div class="find">
        <label class="visually-hidden" for="find-q">
          Search recipes
        </label>
        <input id="find-q" class="input" type="search" value={query} onInput={(e) => setQuery((e.target as HTMLInputElement).value)} placeholder="Search recipes" autoComplete="off" enterKeyHint="search" />
        <label class="visually-hidden" for="find-when">
          Meal or time
        </label>
        <select id="find-when" class="input find__when" value={when} onChange={(e) => setWhen((e.target as HTMLSelectElement).value as When)}>
          {WHENS.map((w) => (
            <option key={w.id} value={w.id}>
              {w.label}
            </option>
          ))}
        </select>
      </div>

      {groups.length > 1 && (
        <div class="chips" role="group" aria-label="Cuisine">
          <button class="chip" aria-pressed={!pick} onClick={() => setCuisine(null)}>
            Every cuisine <span class="num">{recipes.length}</span>
          </button>
          {groups.map((g) => (
            <button key={g.cuisine} class="chip" aria-pressed={pick === g.cuisine} onClick={() => setCuisine(g.cuisine)}>
              {g.cuisine} <span class="num">{g.count}</span>
            </button>
          ))}
        </div>
      )}

      {recipes.length === 0 && filtered && (
        <div class="empty">
          <h2>No recipe matches</h2>
          <p>{browsing ? "Try one ingredient, such as chicken, or another meal." : "Nothing in your pantry makes that. All recipes shows what you would need to buy."}</p>
          <button class="btn btn--quiet" onClick={() => { setQuery(""); setWhen("any"); }}>
            Clear the search
          </button>
        </div>
      )}

      {recipes.length === 0 && filtered ? null : browsing ? (
        <>
          {(pick ? groups.filter((g) => g.cuisine === pick) : groups).map((g) => (
            <section key={g.cuisine} class="cuisine" aria-label={g.cuisine}>
              <h2 class="list-head">
                <span>{g.cuisine}</span>
                <span class="list-head__count num">{g.count}</span>
              </h2>
              <ul class="labels" role="list">
                {recipes.filter((r) => cuisineLabel(r.cuisine) === g.cuisine).slice(0, pick || query ? undefined : PER_CUISINE).map(label)}
              </ul>
              {!pick && !query && g.count > PER_CUISINE && (
                <button class="btn btn--quiet btn--small" onClick={() => { setCuisine(g.cuisine); scrollTo(0, 0); }}>
                  See all {g.count} {g.cuisine}
                </button>
              )}
            </section>
          ))}
          {s.inventory.length === 0 && (
            <div class="empty">
              <h2>Got food in already?</h2>
              <p>Scan a receipt and this list turns into what you can cook tonight.</p>
              <a class="btn btn--quiet" href="#scan" onClick={go("scan")}>
                Scan food
              </a>
            </div>
          )}
          <p class="fineprint">Macros per serving are estimates from CoFID 2021 and USDA FoodData Central, by raw weight. Amounts are sized to your target; buy at least what each recipe lists.</p>
        </>
      ) : (
        <>
          <h2 class="list-head">
            <span>On target{pick ? `: ${pick}` : ""}</span>
            <span class="list-head__count num">{onTarget.length}</span>
          </h2>
          {onTarget.length === 0 && <p class="note">Nothing lands within {s.targets.tolerance}% yet. Allow extras, widen the tolerance, or add a protein source to the pantry.</p>}
          <ul class="labels" role="list">
            {onTarget.map(label)}
          </ul>
          {near.length > 0 && (
            <>
              <h2 class="list-head">
                <span>Close, but outside {s.targets.tolerance}%</span>
                <span class="list-head__count num">{near.length}</span>
              </h2>
              <ul class="labels" role="list">
                {near.slice(0, nearAll ? undefined : NEAR).map(label)}
              </ul>
              {!nearAll && near.length > NEAR && (
                <button class="btn btn--quiet btn--small" onClick={() => setNearAll(true)}>
                  Show {near.length - NEAR} more
                </button>
              )}
            </>
          )}
          <div class="panel">
            <Toggle label="Allow up to 3 extras" hint="Recipes may add a few things to buy" checked={s.allowExtras} onChange={(v) => update(() => ({ allowExtras: v }))} />
          </div>
          {ai && <div class="more">
            <button class="btn btn--quiet" onClick={askMore} aria-busy={asking === "loading"} disabled={asking === "loading"}>
              {asking === "loading" ? "Asking for ideas…" : "Suggest more ideas"}
            </button>
            {typeof asking === "object" && (
              <p class="alert" role="status">
                {asking.message} {asking.fix}
              </p>
            )}
          </div>}
          <p class="fineprint">Macros per serving are estimates from CoFID 2021 and USDA FoodData Central, by raw weight. Each recipe names its sources. Brands and cooking change them.</p>
        </>
      )}

      <RecipeSheet recipe={open} target={target} tolerance={s.targets.tolerance} onClose={() => setOpenId(null)} />
      <TargetsSheet open={targetsOpen} onClose={() => setTargetsOpen(false)} />
    </section>
  );
}

export function RecipeLabel(props: { recipe: Recipe; tolerance: number; onOpen: () => void }) {
  const r = props.recipe;
  const m = r.perServing;
  return (
    <li class="label">
      <button class="label__hit" onClick={props.onOpen} aria-label={`${r.title}, ${Math.round(m.kcal)} kcal, ${Math.round(m.protein)} g protein. Open recipe`} />
      <div class="label__top">
        <h3 class="label__title">{r.title}</h3>
        <span class="label__time">{r.minutes} min</span>
      </div>
      <div class="label__figures">
        <span class="label__kcal">
          <span class="num">{Math.round(m.kcal)}</span>
          <span class="label__unit">kcal</span>
        </span>
        <dl class="label__macros">
          <div>
            <dt>Protein</dt>
            <dd class="num">{Math.round(m.protein)} g</dd>
          </div>
          <div>
            <dt>Carbs</dt>
            <dd class="num">{Math.round(m.carbs)} g</dd>
          </div>
          <div>
            <dt>Fat</dt>
            <dd class="num">{Math.round(m.fat)} g</dd>
          </div>
        </dl>
        {!r.fit.within && <span class="label__off num">{Math.round(r.fit.worstPct)}% off</span>}
      </div>
      {r.extras.length > 0 && <p class="label__buy">To buy: {r.extras.join(", ").toLowerCase()}</p>}
    </li>
  );
}

export { Delta };
