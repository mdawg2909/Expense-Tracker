import { useEffect, useMemo, useState } from "preact/hooks";
import { perMealTarget } from "../../shared/macros";
import { rank, suggestRecipes } from "../../shared/recipes";
import type { Recipe } from "../../shared/types";
import { ApiFailure, moreRecipes } from "../api";
import { serverHasAi } from "../scanFlow";
import { update, useStore } from "../store";
import { Delta, Toggle } from "../ui";
import { RecipeSheet } from "./RecipeSheet";
import { TargetsSheet, TargetsReadout } from "./Targets";

export function RecipesScreen() {
  const s = useStore();
  const target = perMealTarget(s.targets);
  const [extra, setExtra] = useState<Recipe[]>([]);
  const [asking, setAsking] = useState<"idle" | "loading" | { message: string; fix: string }>("idle");
  const [openId, setOpenId] = useState<string | null>(null);
  const [targetsOpen, setTargetsOpen] = useState(false);
  const [ai, setAi] = useState(false); // "Suggest more ideas" needs an AI on the server
  useEffect(() => void serverHasAi().then(setAi), []);

  const local = useMemo(
    () => suggestRecipes({ inventory: s.inventory, staples: s.staples, target, tolerance: s.targets.tolerance, allowExtras: s.allowExtras }),
    [s.inventory, s.staples, s.targets, s.allowExtras],
  );
  const recipes = useMemo(() => {
    const titles = new Set(extra.map((r) => r.title.toLowerCase()));
    return rank([...extra, ...local.filter((r) => !titles.has(r.title.toLowerCase()))]);
  }, [local, extra]);
  const onTarget = recipes.filter((r) => r.fit.within);
  const near = recipes.filter((r) => !r.fit.within);
  const open = recipes.find((r) => r.id === openId) ?? s.saved.find((r) => r.id === openId) ?? null;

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


      {s.inventory.length === 0 ? (
        <div class="empty">
          <h2>Nothing in the pantry yet</h2>
          <p>Recipes are built from what you have. Photograph a receipt or your fridge, or type a list.</p>
          <a class="btn btn--primary" href="#scan">
            Scan food
          </a>
        </div>
      ) : (
        <>
          <h2 class="list-head">
            <span>On target</span>
            <span class="list-head__count num">{onTarget.length}</span>
          </h2>
          {onTarget.length === 0 && <p class="note">Nothing lands within {s.targets.tolerance}% yet. Allow extras, widen the tolerance, or add a protein source to the pantry.</p>}
          <ul class="labels" role="list">
            {onTarget.map((r) => (
              <RecipeLabel key={r.id} recipe={r} tolerance={s.targets.tolerance} onOpen={() => setOpenId(r.id)} />
            ))}
          </ul>
          {near.length > 0 && (
            <>
              <h2 class="list-head">
                <span>Close, but outside {s.targets.tolerance}%</span>
                <span class="list-head__count num">{near.length}</span>
              </h2>
              <ul class="labels" role="list">
                {near.map((r) => (
                  <RecipeLabel key={r.id} recipe={r} tolerance={s.targets.tolerance} onOpen={() => setOpenId(r.id)} />
                ))}
              </ul>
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
          <p class="fineprint">Macros are estimates from USDA FoodData Central and Open Food Facts, per serving. Brands and cooking change them.</p>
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
        <Stamp within={r.fit.within} worst={r.fit.worstPct} />
      </div>
      {r.extras.length > 0 && <p class="label__buy">To buy: {r.extras.join(", ").toLowerCase()}</p>}
    </li>
  );
}

export function Stamp(props: { within: boolean; worst: number }) {
  return (
    <span class={`stamp${props.within ? "" : " stamp--off"}`}>
      <span>{props.within ? "On target" : "Off by"}</span>
      {!props.within && <span class="num">{Math.round(props.worst)}%</span>}
    </span>
  );
}

export { Delta };
