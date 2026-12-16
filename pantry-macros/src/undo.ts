/**
 * One undo at a time, offered in a bar above the tab bar. Changes happen at
 * once and can be taken back, instead of being confirmed first. Kept in
 * memory only: after a reload the change simply stands.
 */
import { useEffect, useState } from "preact/hooks";
import { haptic } from "./haptic";

export interface UndoOffer {
  id: number;
  message: string;
  revert: () => void;
}

let current: UndoOffer | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let held = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const LIFE = 10_000;

function arm() {
  clearTimeout(timer);
  timer = setTimeout(() => (held ? arm() : clearUndo()), LIFE);
}

export function offerUndo(message: string, revert: () => void) {
  current = { id: (current?.id ?? 0) + 1, message, revert };
  arm();
  emit();
}

/** Replace the message and revert of the offer on screen (a scan adding more). */
export const currentUndo = () => current;

export function undoNow() {
  const c = current;
  clearUndo();
  if (!c) return;
  c.revert();
  haptic();
}

export function clearUndo() {
  clearTimeout(timer);
  current = null;
  emit();
}

/** While a finger or focus is on the bar, it does not time out. */
export const holdUndo = (on: boolean) => {
  held = on;
  if (!on && current) arm();
};

export function useUndo(): UndoOffer | null {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => listeners.delete(l);
  }, []);
  return current;
}
