import { useEffect, useState } from "preact/hooks";
import { DEFAULT_STAPLES } from "../shared/foods";
import { DEFAULT_TARGETS, type TargetSettings } from "../shared/macros";
import type { InventoryItem, Recipe } from "../shared/types";

export type Tab = "recipes" | "pantry" | "scan" | "saved" | "shop";

export interface ScanRecord {
  id: string;
  at: number;
  kind: string; // receipt, pantry, list…
  count: number;
  names: string[];
}

export interface ShopItem {
  id: string;
  name: string;
  done: boolean;
  note?: string;
}

export interface PhotoJob {
  id: string;
  label: string; // "Photo 1"
  status: "queued" | "reading" | "failed" | "blurry";
  detail?: string; // what "reading" is doing right now
  error?: { message: string; fix: string };
}

export interface ReviewDraft {
  items: (InventoryItem & { keep: boolean })[];
  dropped: { line: string; why: string }[];
  kinds: string[];
}

export interface State {
  inventory: InventoryItem[];
  staples: string[];
  targets: TargetSettings;
  allowExtras: boolean;
  saved: Recipe[];
  history: ScanRecord[];
  shopping: ShopItem[];
  review: ReviewDraft | null;
  photos: PhotoJob[];
}

const KEY = "pantry-macros:v1";

const initial: State = {
  inventory: [],
  staples: DEFAULT_STAPLES,
  targets: DEFAULT_TARGETS,
  allowExtras: false,
  saved: [],
  history: [],
  shopping: [],
  review: null,
  photos: [],
};

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return initial;
    const s = { ...initial, ...JSON.parse(raw) } as State;
    // a reload mid-read: those photos are waiting again, not reading
    s.photos = s.photos.map((p) => (p.status === "reading" ? { ...p, status: "queued" } : p));
    return s;
  } catch {
    return initial;
  }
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

const TABS: Tab[] = ["recipes", "pantry", "scan", "saved", "shop"];

export function readTab(): Tab {
  const h = location.hash.replace("#", "").split("/")[0] as Tab;
  if (TABS.includes(h)) return h;
  return state.inventory.length ? "recipes" : "scan";
}

export function useTab(): [Tab, (t: Tab) => void] {
  const [tab, set] = useState<Tab>(readTab());
  useEffect(() => {
    const on = () => set(readTab());
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return [tab, (t: Tab) => (location.hash = t)];
}
