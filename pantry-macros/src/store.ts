import { useEffect, useState } from "preact/hooks";
import { sane } from "../shared/budget";
import { DEFAULT_STAPLES } from "../shared/foods";
import { DEFAULT_TARGETS, PRESETS, withPreset, type TargetSettings } from "../shared/macros";
import type { Entry, Leftover } from "../shared/diary";
import type { MyRecipe } from "../shared/mine";
import type { ShopItem, ShopLine } from "../shared/shopping";
import { COMMON_SPICES, nameSpices } from "../shared/spices";
import type { InventoryItem, Recipe } from "../shared/types";

export type Tab = "today" | "recipes" | "scan" | "pantry" | "shop";

export interface ScanRecord {
  id: string;
  at: number;
  kind: string; // receipt, pantry, list…
  count: number;
  names: string[];
  dropped?: { line: string; why: string }[]; // lines left out as not food
  batch?: string; // photos read in one go share a batch
  added?: number; // how many went straight into the pantry
}

export interface PhotoJob {
  id: string;
  label: string; // "Photo 1"
  status: "queued" | "reading" | "failed" | "blurry";
  detail?: string; // what "reading" is doing right now
  progress?: number; // 0 to 1, from Tesseract's own progress events
  soft?: boolean; // readable but soft: everything it finds waits to be checked
  error?: { message: string; fix: string };
}

export interface PlannedMeal {
  day: string; // a dayKey
  recipe: Recipe;
  done?: boolean;
}

export interface WeekPlan {
  servings: number;
  meals: PlannedMeal[];
  buy: ShopLine[]; // what it needs from the shop
  listed: ShopLine[] | null; // what of it went on the shopping list
}

export interface State {
  inventory: InventoryItem[];
  staples: string[];
  spices: string[]; // the rack: ids from shared/spices.ts
  targets: TargetSettings;
  allowExtras: boolean;
  saved: Recipe[];
  mine: MyRecipe[]; // recipes you wrote
  draft: MyRecipe | null; // one being written, kept until it is added
  writing: boolean; // the form is open
  plate: boolean; // plate view: calories hidden everywhere
  diary: Entry[]; // what you ate
  leftovers: Leftover[];
  plan: WeekPlan | null;
  people: number; // how many you usually cook for
  diets: string[];
  dislikes: string[]; // food ids
  history: ScanRecord[];
  shopping: ShopItem[];
  check: InventoryItem[]; // lines the reader was not sure of, waiting for a tap on Scan
  photos: PhotoJob[];
}

const KEY = "pantry-macros:v1";

const initial: State = {
  inventory: [],
  staples: DEFAULT_STAPLES,
  spices: COMMON_SPICES,
  targets: DEFAULT_TARGETS,
  allowExtras: false,
  saved: [],
  mine: [],
  draft: null,
  writing: false,
  plate: false,
  diary: [],
  leftovers: [],
  plan: null,
  people: 1,
  diets: [],
  dislikes: [],
  history: [],
  shopping: [],
  check: [],
  photos: [],
};

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? hydrate(JSON.parse(raw)) : initial;
  } catch {
    return initial;
  }
}

/** Saved data from any version, or a backup file, brought up to date. */
export function hydrate(data: object): State {
  const saved = data as Partial<State> & { review?: { items: InventoryItem[] } | null };
  // an older version kept a review list to confirm: its lines now wait to be checked
  const { review, ...rest } = saved;
  const s = { ...initial, ...rest } as State;
  if (review?.items?.length) s.check = [...(s.check ?? []), ...review.items.map(({ keep: _k, ...i }: InventoryItem & { keep?: boolean }) => i)];
  // spices used to be one switch; it is now a rack, and saved recipes name theirs
  if (!saved.spices && saved.staples && !saved.staples.includes("spices")) s.spices = [];
  if (!s.staples.includes("spices")) s.staples = [...s.staples, "spices"];
  // Low carb was dropped for Quick meals: anyone on it goes back to the default preset
  if (!(s.targets.preset === "custom" || s.targets.preset in PRESETS)) s.targets = withPreset(s.targets, "high-protein");
  s.targets = sane(s.targets); // saved before targets had limits
  s.writing = false;
  s.saved = s.saved.map((r) => nameSpices(r));
  // a reload mid-read: those photos are waiting again, not reading
  s.photos = s.photos.map((p) => (p.status === "reading" ? { ...p, status: "queued" } : p));
  return s;
}

let state: State = typeof localStorage === "undefined" ? initial : load();
const listeners = new Set<() => void>();

export const getState = () => state;

export function update(fn: (s: State) => Partial<State>) {
  state = { ...state, ...fn(state) };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or private mode: keep working in memory */
  }
  listeners.forEach((l) => l());
}

export function useStore(): State {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => listeners.delete(l);
  }, []);
  return state;
}

export const uid = () => Math.random().toString(36).slice(2, 10);

/* ------------------------------------------------ the tab lives in the URL */

const TABS: Tab[] = ["today", "recipes", "scan", "pantry", "shop"];

export function readTab(): Tab {
  const h = location.hash.replace("#", "").split("/")[0] as Tab;
  if (TABS.includes(h)) return h;
  if (["saved", "quick"].includes(h)) return "recipes"; // both are views on Recipes now
  return "today"; // what to cook now is the landing page
}

export function useTab(): [Tab, (t: Tab) => void] {
  const [tab, set] = useState<Tab>(readTab());
  useEffect(() => {
    // a different tab starts at its top; a hash change within the same tab keeps its place
    const on = () => set((was) => {
      const now = readTab();
      if (now !== was) scrollTo(0, 0);
      return now;
    });
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return [tab, (t: Tab) => (location.hash = t)];
}
