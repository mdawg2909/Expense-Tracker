import { go } from "../nav";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { useKitchen } from "../kitchen";
import { FOOD_BY_ID } from "../../shared/foods";
import { findRecipes, refreshed, WHENS, type When } from "../../shared/kitchen";
import { cuisineLabel, cuisinesOf, rank, suggestRecipes } from "../../shared/recipes";
import { minesFor } from "../../shared/mine";
import { verdict } from "../../shared/plate";
import type { Recipe } from "../../shared/types";
import { ApiFailure, moreRecipes } from "../api";
import { serverHasAi } from "../scanFlow";
import { update, useStore } from "../store";
import { Delta, Icon, Plate, Stack, Toggle } from "../ui";
import { writeMine } from "./MineSheet";
import { RecipeSheet } from "./RecipeSheet";
import { TargetsSheet, TargetsReadout } from "./Targets";
import { SavedView } from "./Saved";
import { chickenLed, enoughProtein, proteinFloor } from "../../shared/plan";
import { quickMeals } from "../../shared/quick";
import { QuickView } from "./Quick";
import { batchServings, traybakes } from "../../shared/traybakes";
import { TraybakeView } from "./Traybakes";
import { FeelRow, NothingFits } from "./Feel";
import { felt, goalTarget, GOALS, NO_FEEL, type Feel } from "../../shared/feel";

const PER_CUISINE = 4;
const NEAR = 10;

export function RecipesScreen() {
  const s = useStore();
  const { next, engine: usual, soon } = useKitchen();
  const [feel, setFeel] = useState<Feel>(NO_FEEL);
  // a goal sizes every plate again, so the list, the readout and the recipe all agree
  const target = useMemo(() => goalTarget(next.target, feel.goal), [next.target, feel.goal]);
  const engine = useMemo(() => ({ ...usual, target }), [usual, target]);
  const goal = GOALS.find((g) => g.id === feel.goal)?.label;
  const suits = (rs: Recipe[]) => felt(rs, feel, s.targets.tolerance);
  const [extra, setExtra] = useState<Recipe[]>([]);
  const [asking, setAsking] = useState<"idle" | "loading" | { message: string; fix: string }>("idle");
  const [openId, setOpenId] = useState<string | null>(null);
  const [targetsOpen, setTargetsOpen] = useState(false);
  const [view, setView] = useState<"pantry" | "all" | "quick" | "traybakes" | "saved">(location.hash === "#saved" ? "saved" : location.hash === "#quick" ? "quick" : s.inventory.length ? "pantry" : "all");
  const browsing = view === "all" || view === "quick" || view === "traybakes" || s.inventory.length === 0;
  // food just arrived in an empty pantry: show what it makes
  const had = useRef(s.inventory.length);
  useEffect(() => {
    if (had.current === 0 && s.inventory.length > 0) setView((v) => (v === "all" ? "pantry" : v));
    had.current = s.inventory.length;
  }, [s.inventory.length]);
  const [ai, setAi] = useState(false); // "Suggest more ideas" needs an AI on the server
  useEffect(() => void serverHasAi().then(setAi), []);

  const local = useMemo(
    () => suggestRecipes({ ...engine, allowExtras: browsing || s.allowExtras, browse: browsing }),
    [engine, s.allowExtras, browsing],
  );
  const yours = useMemo(
    () => minesFor(s.mine, engine),
    [s.mine, engine],
  );
  const enough = (r: Recipe) => enoughProtein(r, s.targets.tolerance);
  const pool = useMemo(() => {
    const titles = new Set(extra.map((r) => r.title.toLowerCase()));
    if (browsing) return [...yours, ...local.filter(enough), ...local.filter((r) => !enough(r))]; // fewest things to buy first, short on protein last
    return [...yours, ...rank([...extra, ...local.filter((r) => !titles.has(r.title.toLowerCase()))])];
  }, [local, yours, extra, browsing, s.targets.tolerance]);
  const [query, setQuery] = useState("");
  const [when, setWhen] = useState<When>("any");
  const found = useMemo(() => findRecipes(pool, query, when), [pool, query, when]);
  const recipes = useMemo(() => suits(found), [found, feel]);
  const [nearAll, setNearAll] = useState(false);
  const [lowOpen, setLowOpen] = useState(false);
  const [cuisine, setCuisine] = useState<string | null>(null);
  const groups = useMemo(() => cuisinesOf(recipes), [recipes]);
  const pick = cuisine && groups.some((g) => g.cuisine === cuisine) ? cuisine : null;
  const inPick = (r: Recipe) => !pick || cuisineLabel(r.cuisine) === pick;
  const feeling = feel.goal !== null || feel.tags.length > 0;
  const filtered = query.trim() !== "" || when !== "any" || feeling;
  const own = recipes.filter((r) => r.origin === "mine" && inPick(r));
  const onTarget = chickenLed(recipes.filter((r) => r.origin !== "mine" && r.fit.within && inPick(r)));
  const near = chickenLed(recipes.filter((r) => r.origin !== "mine" && !r.fit.within && enough(r) && inPick(r)));
  const low = recipes.filter((r) => r.origin !== "mine" && !r.fit.within && !enough(r) && inPick(r));
  const [finding, setFinding] = useState(false);
  const label = (r: Recipe) => <RecipeLabel key={r.id} recipe={r} soon={soon} onOpen={() => setOpenId(r.id)} />;
  const quickAll = useMemo(() => (view === "quick" ? quickMeals(engine, new Date().getHours(), yours) : null), [view, engine, yours]);
  const bakesAll = useMemo(() => (view === "traybakes" ? traybakes(engine) : null), [view, engine]);
  // Quick and Traybakes keep their own groups; the same choices narrow each one
  const whole = quickAll ? [...quickAll.ready, ...quickAll.fifteen, ...quickAll.twenty] : bakesAll ? [...bakesAll.forget, ...bakesAll.later] : found;
  const shown = quickAll || bakesAll ? suits(whole) : recipes;
  const at = cuisine && (quickAll || bakesAll) ? shown.filter((r) => cuisineLabel(r.cuisine) === cuisine) : shown;
  const keep = (rs: Recipe[]) => rs.filter((r) => at.includes(r));
  const quick = quickAll && { ready: keep(quickAll.ready), fifteen: keep(quickAll.fifteen), twenty: keep(quickAll.twenty) };
  const bakes = bakesAll && { forget: keep(bakesAll.forget), later: keep(bakesAll.later) };
  const clear = () => { setFeel(NO_FEEL); setCuisine(null); setQuery(""); setWhen("any"); };
  const row = <FeelRow id="cuisine" usual={next.target} recipes={whole} shown={shown} tolerance={s.targets.tolerance} feel={feel} onFeel={setFeel} cuisine={quickAll || bakesAll ? cuisine : pick} onCuisine={setCuisine} />;
  const saved = useMemo(() => s.saved.map((r) => refreshed(r, s.inventory, s.staples, s.spices)), [s.saved, s.inventory, s.staples, s.spices]);
  // from Saved, open the saved one: the amounts you kept, not today's
  const open = (view === "saved" ? saved.find((r) => r.id === openId) : undefined) ?? whole.find((r) => r.id === openId) ?? pool.find((r) => r.id === openId) ?? null;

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
        <button class="btn btn--quiet btn--small" onClick={() => writeMine()}>
          <Icon.plus /> {s.draft ? "Finish yours" : "Add yours"}
        </button>
      </header>

      <TargetsReadout target={view === "saved" ? next.target : target} resized={next.changed} goal={view === "saved" ? undefined : goal} onEdit={() => setTargetsOpen(true)} />

      <div class="source">
      <div class="switch" role="group" aria-label="Which recipes">
        <button class="switch__btn" aria-pressed={view === "pantry" && !browsing} disabled={s.inventory.length === 0} aria-label="Your pantry" onClick={() => setView("pantry")}>
          Pantry
        </button>
        <button class="switch__btn" aria-pressed={view === "all" || (view === "pantry" && browsing)} aria-label="All recipes" onClick={() => setView("all")}>
          All
        </button>
        <button class="switch__btn" aria-pressed={view === "quick"} aria-label="Quick meals" onClick={() => setView("quick")}>
          Quick
        </button>
        <button class="switch__btn" aria-pressed={view === "traybakes"} onClick={() => setView("traybakes")}>
          Traybakes
        </button>
        <button class="switch__btn" aria-pressed={view === "saved"} onClick={() => setView("saved")}>
          Saved
        </button>
      </div>
        {(view === "pantry" || view === "all") && <button
          class="icon-btn"
          aria-label={finding ? "Close search" : "Search and filter"}
          aria-expanded={finding}
          onClick={() => {
            if (finding) { setQuery(""); setWhen("any"); }
            setFinding(!finding);
          }}
        >
          {finding ? <Icon.close /> : <Icon.search />}
        </button>}
      </div>

      {view === "saved" ? <SavedView mine={yours} saved={saved} soon={soon} onOpen={setOpenId} onBrowse={() => setView("all")} /> : quick ? <>{row}{at.length ? <QuickView quick={quick} floor={proteinFloor(target, s.targets.tolerance)} label={label} /> : <NothingFits what="quick meals" onClear={clear} />}</> : bakes ? <>{row}{at.length ? <TraybakeView bakes={bakes} label={label} /> : <NothingFits what="traybakes" onClear={clear} />}</> : <>
      {finding && <div class="find">
        <label class="visually-hidden" for="find-q">
          Search recipes
        </label>
        <input id="find-q" ref={(el) => { if (el && !el.dataset.met) { el.dataset.met = "1"; el.focus(); } }} class="input" type="search" value={query} onInput={(e) => setQuery((e.target as HTMLInputElement).value)} placeholder="Search recipes" autoComplete="off" enterKeyHint="search" />
        <label class="visually-hidden" for="find-when">
          Meal or time
        </label>
        <select id="find-when" class="input select find__when" value={when} onChange={(e) => setWhen((e.target as HTMLSelectElement).value as When)}>
          {WHENS.map((w) => (
            <option key={w.id} value={w.id}>
              {w.label}
            </option>
          ))}
        </select>
      </div>}

      {row}

      {recipes.length === 0 && filtered && (
        <div class="empty">
          <h2>No recipe matches</h2>
          <p>{browsing ? feeling ? "Take one choice off, or search for something else." : "Try one ingredient, such as chicken, or another meal." : "Nothing in your pantry makes that. All recipes shows what you would need to buy."}</p>
          <button class="btn btn--quiet" onClick={clear}>
            Clear {feeling ? "the choices" : "the search"}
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
                {chickenLed(recipes.filter((r) => cuisineLabel(r.cuisine) === g.cuisine), (r) => `${enough(r)}/${r.extras.length}`).slice(0, pick || query ? undefined : PER_CUISINE).map(label)}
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
          {own.length > 0 && (
            <>
              <h2 class="list-head">
                <span>Yours</span>
                <span class="list-head__count num">{own.length}</span>
              </h2>
              <ul class="labels" role="list">
                {own.slice(0, pick || query ? undefined : 3).map(label)}
              </ul>
              {!pick && !query && own.length > 3 && (
                <button class="btn btn--quiet btn--small" onClick={() => { setView("saved"); scrollTo(0, 0); }}>
                  See all {own.length} of yours
                </button>
              )}
            </>
          )}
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
          {low.length > 0 && (lowOpen || query.trim() !== "" ? (
            <>
              <h2 class="list-head">
                <span>Low on protein</span>
                <span class="list-head__count num">{low.length}</span>
              </h2>
              <ul class="labels" role="list">
                {low.map(label)}
              </ul>
            </>
          ) : (
            <button class="btn btn--quiet btn--small" onClick={() => setLowOpen(true)}>
              Show {low.length} low on protein
            </button>
          ))}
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

      </>}

      <RecipeSheet recipe={open} goal={view === "saved" ? undefined : goal} batch={bakes ? batchServings(s.people) : undefined} target={view === "saved" ? next.target : target} tolerance={s.targets.tolerance} onClose={() => setOpenId(null)} />
      <TargetsSheet open={targetsOpen} onClose={() => setTargetsOpen(false)} />
    </section>
  );
}

export function RecipeLabel(props: { recipe: Recipe; soon?: string[]; onOpen: () => void }) {
  const { plate } = useStore();
  const r = props.recipe;
  const m = r.perServing;
  const use = props.soon?.find((id) => r.ingredients.some((i) => i.foodId === id));
  return (
    <li class={`label${plate ? " is-plate" : ""}`}>
      <button class="label__hit" onClick={props.onOpen} aria-label={`${r.title}, ${plate ? verdict(r.fit).toLowerCase() : `${Math.round(m.kcal)} kcal`}, ${Math.round(m.protein)} g protein. Open recipe`} />
      <Stack recipe={r} />
      <div class="label__top">
        <h3 class="label__title">{r.title}</h3>
        <span class="label__time">{r.minutes} min</span>
      </div>
      <div class="label__figures">
        {plate ? <Plate macros={m} /> : (
          <span class="label__kcal">
            <span class="num">{Math.round(m.kcal)}</span>
            <span class="label__unit">kcal</span>
          </span>
        )}
        <dl class="label__macros">
          <div>
            <dt class="key key--protein">Protein</dt>
            <dd class="num">{Math.round(m.protein)} g</dd>
          </div>
          <div>
            <dt class="key key--carbs">Carbs</dt>
            <dd class="num">{Math.round(m.carbs)} g</dd>
          </div>
          <div>
            <dt class="key key--fat">Fat</dt>
            <dd class="num">{Math.round(m.fat)} g</dd>
          </div>
        </dl>
        {!plate && !r.fit.within && <span class="label__off num">{Math.round(r.fit.worstPct)}% off</span>}
      </div>
      {plate && !r.fit.within && <p class="label__buy">{verdict(r.fit)}</p>}
      {use && <p class="label__buy label__use">Uses your {FOOD_BY_ID[use].name.toLowerCase()}</p>}
      {r.extras.length > 0 && <p class="label__buy">To buy: {r.extras.join(", ").toLowerCase()}</p>}
    </li>
  );
}

export { Delta };
