import { useEffect, useState } from "preact/hooks";
import { describeQty } from "../../shared/receipt";
import { getPhoto } from "../photos";
import { addFiles, confirmReview, processQueue, removeJob, retry, serverHasAi, submitText } from "../scanFlow";
import { update, useStore, type PhotoJob } from "../store";
import { Sheet } from "../ui";

export function ScanScreen() {
  const s = useStore();
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const review = s.review;
  const keep = review?.items.filter((i) => i.keep).length ?? 0;

  const [ai, setAi] = useState(false);
  useEffect(() => {
    void processQueue(); // photos left waiting from last time
    void serverHasAi().then(setAi);
  }, []);

  const onFiles = (e: Event) => {
    const input = e.target as HTMLInputElement;
    if (input.files?.length) void addFiles(input.files);
    input.value = "";
  };

  return (
    <section class="screen" aria-labelledby="scan-h">
      <header class="screen__head">
        <h1 id="scan-h">Scan</h1>
      </header>

      {import.meta.env.MODE === "artifact" ? (
        // the artifact copy: no photo reader inside a Claude page; iPhone Live Text reads receipts into the box
        <div class="capture">
          <button class="btn btn--primary btn--wide capture__main" onClick={() => setTyping(true)}>
            Paste or type your food
          </button>
          <ol class="note steps">
            <li>Open the iPhone Camera app and point it at the receipt.</li>
            <li>Tap the text button in the corner of the picture (lines in a bracket), then Copy All.</li>
            <li>Come back here, tap the button above, then touch and hold the box and choose Paste.</li>
          </ol>
          <p class="note">A receipt photo you already took works the same way: open it in Photos, tap the text button, then Copy All. Or type what is in your fridge.</p>
        </div>
      ) : (
        <div class="capture">
        <label class="btn btn--primary btn--wide capture__main">
          <input class="visually-hidden" type="file" accept="image/*" capture="environment" onChange={onFiles} />
          Take a photo
        </label>
        <div class="capture__row">
          <label class="btn btn--quiet">
            <input class="visually-hidden" type="file" accept="image/*" multiple onChange={onFiles} />
            Choose photos
          </label>
          <button class="btn btn--quiet" onClick={() => setTyping(true)}>
            Type or paste
          </button>
        </div>
        <p class="note">
          {ai
            ? "A receipt, a fridge shelf or ingredients on the counter. Several photos are fine; each is deleted once it is read."
            : "Receipts are read on your phone: lay one flat and fill the frame. Each photo is deleted once it is read. For a fridge or loose food, tap Type or paste."}
        </p>
      </div>
      )}

      {s.photos.length > 0 && (
        <ul class="jobs" role="list" aria-label="Photos">
          {s.photos.map((p) => (
            <Job key={p.id} job={p} />
          ))}
        </ul>
      )}

      {review && (
        <div class="review">
          <h2 class="list-head">
            <span>Found</span>
            <span class="list-head__count num">{review.items.length}</span>
          </h2>
          {notice && <p class="note">{notice}</p>}
          <ul class="rows" role="list">
            {review.items.map((i) => (
              <li key={i.id} class={`row${i.uncertain ? " row--check" : ""}`}>
                <label class="row__hit row__hit--check">
                  <input
                    type="checkbox"
                    checked={i.keep}
                    onChange={() => update((st) => ({ review: st.review && { ...st.review, items: st.review.items.map((x) => (x.id === i.id ? { ...x, keep: !x.keep } : x)) } }))}
                  />
                  <span class="row__main">
                    <span class="row__name">{i.name}</span>
                    {i.uncertain && i.reason && <span class="row__reason">{i.reason}</span>}
                    {i.raw && <span class="row__raw">{i.raw.replace(/\s+/g, " ")}</span>}
                  </span>
                  <span class="row__qty">{describeQty(i)}</span>
                </label>
              </li>
            ))}
          </ul>
          {review.dropped.length > 0 && (
            <details class="sources">
              <summary>Left out {review.dropped.length} lines that are not food</summary>
              <ul role="list">
                {review.dropped.map((d, n) => (
                  <li key={n}>
                    <span class="row__raw">{d.line.replace(/\s+/g, " ")}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <div class="review__actions">
            <button class="btn btn--quiet" onClick={() => update(() => ({ review: null }))}>
              Discard
            </button>
            <button
              class="btn btn--primary btn--grow"
              disabled={keep === 0}
              onClick={() => {
                confirmReview();
                location.hash = "recipes";
              }}
            >
              Add {keep} and see recipes
            </button>
          </div>
          <p class="fineprint">Flagged items go in too. Fix them any time in Pantry.</p>
        </div>
      )}

      {!review && s.photos.length === 0 && s.history.length > 0 && (
        <>
          <h2 class="list-head">
            <span>Earlier scans</span>
          </h2>
          <ul class="rows" role="list">
            {s.history.slice(0, 12).map((h) => (
              <li key={h.id} class="row">
                <div class="row__hit">
                  <span class="row__main">
                    <span class="row__name">
                      {h.count} {h.count === 1 ? "item" : "items"} from a {h.kind === "other" ? "photo" : h.kind}
                    </span>
                    <span class="row__raw">{h.names.join(", ")}</span>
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

      <Sheet
        open={typing}
        title="Type, paste or scan text"
        onClose={() => setTyping(false)}
        actions={
          <button
            class="btn btn--primary btn--wide"
            disabled={!text.trim()}
            onClick={async () => {
              setTyping(false);
              setNotice(await submitText(text));
              setText("");
            }}
          >
            Read the list
          </button>
        }
      >
        <label class="field">
          <span class="field__label">One item per line, or the text of a receipt</span>
          <textarea class="input input--area" rows={8} value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} placeholder={"chicken breast 1kg\n6 eggs\nbasmati rice 1kg\nbroccoli"} data-autofocus />
        </label>
        <p class="note">To read a receipt: in the Camera or Photos app, tap the text button on the picture, then Copy All, and paste it here. Or tap the box twice and choose Scan Text, if your iPhone offers it here.</p>
      </Sheet>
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
  return (
    <li class={`job job--${p.status}`}>
      <div class="job__thumb">{src && <img src={src} alt="" width="56" height="56" />}</div>
      <div class="job__body" aria-live="polite">
        <span class="job__label">{p.label}</span>
        {p.status === "reading" && <span class="job__state">{p.detail ?? "Reading…"}</span>}
        {p.status === "queued" && <span class="job__state">Waiting</span>}
        {p.error && (
          <>
            <span class="job__error">{p.error.message}</span>
            <span class="job__fix">{p.error.fix}</span>
          </>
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
