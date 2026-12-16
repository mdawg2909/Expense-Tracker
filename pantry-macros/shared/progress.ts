/**
 * Tesseract logs its own progress while it works. This turns a log message
 * into what the progress bar shows; anything without a real fraction is
 * dropped rather than guessed.
 */
export interface ReadProgress {
  stage: "preparing" | "reading";
  fraction: number;
}

export function readProgress(m: { status: string; progress: number }): ReadProgress | null {
  const fraction = Math.min(1, Math.max(0, m.progress));
  if (m.status === "recognizing text") return { stage: "reading", fraction };
  if (/loading (language traineddata|tesseract core)/.test(m.status) && fraction > 0) return { stage: "preparing", fraction };
  return null;
}
