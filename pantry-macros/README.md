# Pantry Macros

## Setup

Free, with no AI model and no computer left running. Receipt photos are read on the phone by Tesseract, an open-source text reader that runs inside Safari. The app's receipt rules turn the text into food, and the macros come from a bundled table built from the UK's CoFID 2021 and USDA FoodData Central, each food tagged with its source row. Fridge shelves and loose ingredients have no words to read, so type those (**Scan → Type a list**).

Needs Node 20 or later.

```sh
cd pantry-macros
npm install
npm run dev        # live reload at http://localhost:5173
```

`npm install` brings the text reader; `npm run dev` and `npm run build` copy it into `public/ocr`, so the app serves it itself. The phone downloads it once (about 7 MB) the first time you scan a photo, then keeps it.

### Optional: an AI for fridge and ingredient photos

If you ever want photos of a fridge or loose food read too, the server can use an AI. Nothing below is needed for receipts.

- **On your computer, free:** an AI app with a local server and a model that can see images (Bionic, Ollama, LM Studio, Jan…). Set `AI_PROVIDER=local` in `.env`, run `npm run find-ai` to check it is found, then `npm start` and open the printed phone address. The computer must stay on.
- **Claude:** `AI_PROVIDER=anthropic` with `ANTHROPIC_API_KEY`. Paid per photo.

With an AI set up, the app still reads receipts on the phone first and only sends a photo when it finds no receipt in it. "Suggest more ideas" on the Recipes tab also appears.

Checks:

```sh
npm test                                        # receipt and photo-text parsing, recipe fitting, schemas, retry, AI errors
npm run typecheck
node tests/e2e/flow.mjs http://localhost:5173   # with `npm run dev` running; needs Playwright
```

## Environment variables

Put these in `pantry-macros/.env`. Only the server reads them; nothing reaches the phone.

| Variable | Default | What it does |
| --- | --- | --- |
| `AI_PROVIDER` | `none` | `none`: free, receipts read on the phone. `local`: also an AI on your computer for fridge photos. `anthropic`: Claude instead. |
| `LOCAL_AI_URL` | `auto` | Only for `local`. Where your AI app's server listens, such as `http://127.0.0.1:1234/v1`. `auto` finds it. |
| `LOCAL_AI_MODEL` | `auto` | The model to use. `auto` picks one that can see images. |
| `LOCAL_AI_KEY` | none | Only if your AI app's server asks for an API key. |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | none | Only for `AI_PROVIDER=anthropic`. |
| `FDC_API_KEY` | none | Optional USDA FoodData Central key, used only for foods the bundled table doesn't have. Without it those come from Open Food Facts. |

## Deploy

Free on Vercel's Hobby plan, with no keys:

1. Push the repository to GitHub, then in Vercel choose **Add New → Project** and import it.
2. Set **Root Directory** to `pantry-macros`. `vercel.json` sets the build.
3. Deploy. Add environment variables under **Settings → Environment Variables** only if you want them: `FDC_API_KEY` (free) for foods the bundled table lacks, or `AI_PROVIDER=anthropic` with a key.

Any static host can serve the built `dist` folder too. Without the `/api/pantry` function, receipts are still read on the phone and use the bundled nutrition table.

## Add to Home Screen

1. On your iPhone, open your Vercel address (or the phone address that `npm start` printed) in Safari.
2. Tap the Share button, then **Add to Home Screen**, then **Add**.
3. Open Pantry Macros from the Home Screen icon. Your pantry, diary, plans and lists stay on the phone. Use **Today → Preferences → Save a backup** to keep a copy or move to a new one.

Over plain `http://` on your Wi-Fi, iOS does not allow two things: keeping the screen awake in cook mode (the app tells you to turn off Auto-Lock instead) and opening without a connection. Both work from an `https://` address.
