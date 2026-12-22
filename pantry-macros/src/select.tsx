/** Select several rows, then do one thing to all of them. Used by Pantry and Shopping. */
import { useState } from "preact/hooks";

export interface Selecting {
  on: boolean;
  ids: Set<string>;
  start: () => void;
  stop: () => void;
  toggle: (id: string) => void;
  all: () => void;
}

/** `list` is what can be picked now: a row that goes away is no longer picked. */
export function useSelecting(list: { id: string }[]): Selecting {
  const [picked, setPicked] = useState<string[] | null>(null);
  const ids = new Set(list.filter((x) => picked?.includes(x.id)).map((x) => x.id));
  return {
    on: picked != null && list.length > 0,
    ids,
    start: () => setPicked([]),
    stop: () => setPicked(null),
    toggle: (id) => setPicked(ids.has(id) ? [...ids].filter((x) => x !== id) : [...ids, id]),
    all: () => setPicked(ids.size === list.length ? [] : list.map((x) => x.id)),
  };
}

/** The buttons beside the screen's title. */
export function SelectTools(props: { sel: Selecting; count: number }) {
  const { sel, count } = props;
  if (!count) return null;
  if (!sel.on)
    return (
      <button class="btn btn--quiet btn--small" onClick={sel.start}>
        Select
      </button>
    );
  return (
    <>
      <button class="btn btn--quiet btn--small" onClick={sel.all}>
        {sel.ids.size === count ? "Select none" : "Select all"}
      </button>
      <button class="btn btn--quiet btn--small" onClick={sel.stop}>
        Cancel
      </button>
    </>
  );
}
