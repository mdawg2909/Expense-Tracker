import { useEffect, useState } from "preact/hooks";
import { describeQty, NOT_FOOD } from "../../shared/receipt";
import { justScanned } from "../../shared/scans";
import type { InventoryItem } from "../../shared/types";
import { forget, remember } from "../learned";
import { go } from "../nav";
import { getPhoto } from "../photos";
import { acceptChecked, addBack, addFiles, dropChecked, processQueue, removeJob, retry, serverHasAi, submitText } from "../scanFlow";
import { useStore, type PhotoJob } from "../store";
import { Dock, Sheet } from "../ui";
import { EditSheet } from "./Pantry";

/** Why a line was left out, for the ones worth a second look (till lines are not). */
const WHY: Record<string, string> = {
  "not food": "Not food",
  "you said not food": "You said this is not food",
  "not for cooking": "A drink or snack, not cooked with",
  "could not read": "Could not read it",
};

export function ScanScreen() {
  const s = useStore();
  const [typing, setTyping] = useState(location.hash === "#scan/type"); // "Type a list" on Today
  const [text, setText] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [fixing, setFixing] = useState<InventoryItem | null>(null);

  const [ai, setAi] = useState(false);
  useEffect(() => {
    // the address goes back to Scan, so a reload does not open the list again
    if (location.hash === "#scan/type") history.replaceState(null, "", "#scan");
    void processQueue(); // photos left waiting from last time
    void serverHasAi().then(setAi);
  }, []);

  const onFiles = (e: Event) => {
    const input = e.target as HTMLInputElement;
    if (input.files?.length) void addFiles(input.files);
    input.value = "";
    setNotice(null);
  };

  const notFood = (i: InventoryItem) => {
    if (i.raw) {
      const raw = i.raw;
      remember(raw, NOT_FOOD);
      dropChecked(i, "Marked as not food. It will be left out next time", () => forget(raw));
    } else dropChecked(i, `Removed ${i.name}`);
  };
  const skip = (i: InventoryItem) => dropChecked(i, `Skipped ${i.foodId ? i.name : "the line"}`);
  const last = s.history[0];
  const leftOut = (last?.dropped ?? []).filter((d) => d.why in WHY);
  const quiet = s.photos.length === 0 && s.check.length === 0;
  const reading = s.photos.some((p) => p.status === "queued" || p.status === "reading");
  const done = reading ? null : justScanned(s.history, Date.now());
  const earlier = s.history.filter((h) => !done || h.batch !== done.batch);
  const artifact = import.meta.env.MODE === "artifact";

  return (
    <section class="screen screen--dock" aria-labelledby="scan-h">
      <header class="screen__head">
        <h1 id="scan-h">Scan</h1>
      </header>

      {quiet && !notice && !done && (
        <p class="lead">
          {artifact
            ? "Copy the text of a receipt with Live Text in the Camera or Photos app, then paste it here. Or type what you have."
            : ai
              ? "Photograph a receipt, a fridge shelf or ingredients. Food goes straight into your pantry; anything unclear waits here."
              : "Photograph a receipt. Food goes straight into your pantry; anything the reader is unsure of waits here for you."}
        </p>
      )}
      {quiet && s.history.length === 0 && (
        <>
        <h2 class="list-head" id="slip-h">How it reads your receipt</h2>
        <ol class="slip" aria-labelledby="slip-h">
          <li><span class="row__raw">CHKN BRST FLT 1KG</span><span class="slip__to">Chicken breast, 1 kg</span></li>
          <li><span class="row__raw">BRCCLI 360G</span><span class="slip__to">Broccoli, 360 g</span></li>
          <li><span class="row__raw">CARRIER BAG</span><span class="slip__to slip__to--out">Left out</span></li>
        </ol>
        </>
      )}
      {notice && (
        <p class="lead" role="status">
          {notice}
        </p>
      )}

      {done && (
        <section class="start" aria-labelledby="done-h">
          <h2 id="done-h">
            {done.added} {done.added === 1 ? "item" : "items"} added
          </h2>
          <p>{s.check.length ? `Your pantry is up to date, apart from ${s.check.length === 1 ? "one line" : `${s.check.length} lines`} to check below.` : "Your pantry is up to date."}</p>
          <div class="pick__actions">
            <a class="btn btn--primary btn--grow" href="#recipes" onClick={go("recipes")}>
              See meals you can make
            </a>
            <a class="btn btn--quiet" href="#pantry" onClick={go("pantry")}>
              Pantry
            </a>
          </div>
        </section>
      )}

      {s.photos.length > 0 && (
        <ul class="jobs" role="list" aria-label="Photos">
          {s.photos.map((p) => (
            <Job key={p.id} job={p} />
          ))}
        </ul>
      )}

      {s.check.length > 0 && (
        <section class="check" aria-labelledby="check-h">
          <h2 class="list-head" id="check-h">
            <span>Check</span>
            <span class="list-head__count num">{s.check.length}</span>
          </h2>
          <p class="note">The reader was not sure of {s.check.length === 1 ? "this line" : "these lines"}. Nothing here is in your pantry yet.</p>
          <ul class="rows" role="list">
            {s.check.map((i) => (
              <li key={i.id} class="row row--check">
                <div class="row__hit">
                  <span class="row__main">
                    <span class="row__name">{i.foodId ? i.name : "Not recognised"}</span>
                    {i.foodId && i.reason && <span class="row__reason">{i.reason}</span>}
                    {i.raw && <span class="row__raw">{i.raw.replace(/\s+/g, " ")}</span>}
                  </span>
                  {i.quantity != null && <span class="row__qty">{describeQty(i)}</span>}
                </div>
                <span class="row__actions">
                  <button class="btn btn--small" onClick={() => setFixing(i)}>
                    Fix
                  </button>
                  {i.foodId && (i.grams != null || i.quantity != null) && (
                    <button class="btn btn--small" onClick={() => acceptChecked(i)}>
                      Keep
                    </button>
                  )}
                  <button class="btn btn--quiet btn--small" onClick={() => skip(i)}>
                    Skip
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {leftOut.length > 0 && (
        <details class="sources">
          <summary>
            Last scan left out {leftOut.length} {leftOut.length === 1 ? "line" : "lines"}
          </summary>
          <ul role="list" class="left-out">
            {leftOut.map((d) => (
              <li key={d.line} class="left-out__row">
                <span class="row__main">
                  <span class="row__raw">{d.line.replace(/\s+/g, " ")}</span>
                  <span class="row__sub">{WHY[d.why]}</span>
                </span>
                <button class="btn btn--quiet btn--small" onClick={() => addBack(d.line)} aria-label={`Add back ${d.line.replace(/\s+/g, " ")}`}>
                  Add back
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {quiet && earlier.length > 0 && (
        <>
          <h2 class="list-head">
            <span>Earlier scans</span>
          </h2>
          <ul class="rows" role="list">
            {earlier.slice(0, 12).map((h) => (
              <li key={h.id} class="row">
                <div class="row__hit">
                  <span class="row__main">
                    <span class="row__name">
                      {h.count} {h.count === 1 ? "item" : "items"} from a {h.kind === "other" ? "photo" : h.kind}
                    </span>
                    <span class="row__sub">{h.names.join(", ")}</span>
                  </span>
                  <time class="row__qty" dateTime={new Date(h.at).toISOString()}>
                    {new Date(h.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                  </time>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <Dock>
        {artifact ? (
          <button class={`btn btn--wide ${done ? "btn--quiet" : "btn--primary"}`} onClick={() => setTyping(true)}>
            Paste or type your food
          </button>
        ) : (
          <>
            <label class={`btn btn--wide ${done ? "btn--quiet" : "btn--primary"}`}>
              <input class="visually-hidden" type="file" accept="image/*" capture="environment" onChange={onFiles} />
              Take a photo
            </label>
            <div class="dock__row">
              <label class="btn btn--quiet">
                <input class="visually-hidden" type="file" accept="image/*" multiple onChange={onFiles} />
                Choose photos
              </label>
              <button class="btn btn--quiet" onClick={() => setTyping(true)}>
                Type a list
              </button>
            </div>
          </>
        )}
      </Dock>

      <Sheet
        open={typing}
        title="Type or paste a list"
        onClose={() => setTyping(false)}
        actions={
          <button
            class="btn btn--primary btn--wide"
            disabled={!text.trim()}
            onClick={async () => {
              // clear first: the lookup can be slow, and a list typed meanwhile must survive it
              const list = text;
              setText("");
              setTyping(false);
              const r = await submitText(list);
              setNotice(
                r.added || r.check
                  ? null
                  : "Nothing in that list matched a food. Try one item per line, such as chicken breast 1kg.",
              );
            }}
          >
            Add to pantry
          </button>
        }
      >
        <label class="field">
          <span class="field__label">One item per line, or the text of a receipt</span>
          <textarea class="input input--area" rows={8} value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} placeholder={"chicken breast 1kg\n6 eggs\nbasmati rice 1kg\nbroccoli"} data-autofocus />
        </label>
        <p class="note">To paste a receipt, tap the text button on a photo of it in Camera or Photos, then Copy All.</p>
      </Sheet>

      <EditSheet
        item={fixing}
        onClose={() => setFixing(null)}
        onSave={(next) => acceptChecked(next)}
        onRemove={() => fixing && notFood(fixing)}
        removeLabel={fixing?.raw ? "Not food" : "Remove"}
        saveLabel="Add to pantry"
      />
    </section>
  );
}

function Job(props: { job: PhotoJob }) {
  const p = props.job;
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let url: string | null = null;
    getPhoto(p.id).then((b) => b && setSrc((url = URL.createObjectURL(b))));
    return () => url && URL.revokeObjectURL(url);
  }, [p.id]);
  const pct = Math.round((p.progress ?? 0) * 100);
  return (
    <li class={`job job--${p.status}`}>
      <div class="job__thumb">{src && <img src={src} alt="" width="56" height="56" />}</div>
      <div class="job__body">
        <span class="job__label">{p.label}</span>
        {p.status === "reading" && (
          <>
            <span class="job__state">{p.detail ?? "Reading the receipt"}</span>
            <span class="meter" role="progressbar" aria-label={`${p.label}: ${p.detail ?? "reading"}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
              <span class="meter__fill" style={{ transform: `scaleX(${(p.progress ?? 0).toFixed(3)})` }} />
            </span>
          </>
        )}
        {p.status === "queued" && <span class="job__state">Waiting</span>}
        {p.error && (
          <span class="job__error" role="alert">
            <span>{p.error.message}</span>
            <span class="job__fix">{p.error.fix}</span>
          </span>
        )}
        {(p.status === "failed" || p.status === "blurry") && (
          <span class="job__actions">
            <button class="btn btn--small" onClick={() => retry(p.id)}>
              {p.status === "blurry" ? "Send anyway" : "Retry"}
            </button>
            <button class="btn btn--quiet btn--small" onClick={() => void removeJob(p.id)}>
              Remove
            </button>
          </span>
        )}
      </div>
    </li>
  );
}
