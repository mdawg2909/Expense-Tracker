# Pantry Macros

## Setup

Needs Node 20 or later.

```sh
cd pantry-macros
npm install
cp .env.example .env    # then fill in the keys below
npm run dev             # http://localhost:5173, the API is served at /api/pantry
```

To try it on your iPhone during development, open `http://<your computer's LAN IP>:5173` in Safari on the same Wi-Fi. The camera opens over plain HTTP from a file input, but the screen wake lock in cook mode needs HTTPS, so test that on a deployed URL.

Checks:

```sh
npm test                                   # receipt parsing, recipe fitting, schema validation and retry
npm run typecheck
node tests/e2e/flow.mjs http://localhost:5173   # needs `npm run dev` running and Playwright installed
```

## Environment variables

Set these in `.env` locally and in the Vercel project settings for deploys. They are read only by the serverless function in `api/pantry.ts`; none reach the browser.

| Variable | Required | What it does |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | For photos | Reads receipt and food photos, and powers "Suggest more ideas". Without it, typed or pasted lists and the built-in recipes still work, and photo uploads say so. |
| `ANTHROPIC_MODEL` | No | Model ID. Defaults to `claude-opus-5-5`. |
| `FDC_API_KEY` | No | USDA FoodData Central key for live nutrition lookups. Without it the app uses its bundled USDA values, and Open Food Facts for anything not in them. |

## Deploy

The app is a static Vite build plus one Vercel serverless function (`api/pantry.ts`).

1. Push the repository to GitHub.
2. In Vercel, import the repository and set **Root Directory** to `pantry-macros`. The framework preset is Vite; `vercel.json` sets the build command, output folder and a 60-second function limit.
3. Add the environment variables above under Settings → Environment Variables.
4. Deploy. With the Vercel CLI instead: `cd pantry-macros && npx vercel --prod`.

## Add to Home Screen

1. Open the deployed URL in Safari on your iPhone.
2. Tap the Share button, then **Add to Home Screen**, then **Add**.
3. Open Pantry Macros from the Home Screen icon. It runs full screen, keeps your pantry, saved recipes and lists on the phone, and opens without a connection.
