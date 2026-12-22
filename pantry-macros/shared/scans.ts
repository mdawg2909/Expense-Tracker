/** What a scan just did, so the Scan screen can say so. */
export interface Counted {
  at: number;
  batch?: string; // photos read in one go share a batch
  added?: number; // how many foods went straight into the pantry
}

const FRESH = 60 * 60_000;

/** The latest scan's total, newest first in `history`. Null when there is nothing worth saying. */
export function justScanned(history: Counted[], now: number): { batch: string; added: number } | null {
  const last = history[0];
  if (!last?.batch || now - last.at > FRESH) return null;
  const added = history.filter((h) => h.batch === last.batch).reduce((a, h) => a + (h.added ?? 0), 0);
  return added > 0 ? { batch: last.batch, added } : null;
}
