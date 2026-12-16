# Pantry Macros

## Setup

There are two free ways to read receipts:

- **On the iPhone, no server AI:** in Scan, tap **Type or paste**, then tap the text box again and choose **Scan Text**. iPhone Live Text reads the receipt on the phone and the app turns it into your pantry. Set `AI_PROVIDER=none` and the app can be hosted anywhere, Vercel included. Photos of a fridge or loose ingredients need an AI, so type those.
- **Photos read by an AI on your computer**, set up below.

Needs Node 20 or later, and for photos a free AI on your computer. [Ollama](https://ollama.com) is the simplest; LM Studio works too.

1. Install Ollama and pull a vision model (about 6 GB; a smaller option is `gemma3:4b`):

   ```sh
   ollama pull qwen2.5vl:7b
   ```

2. Install and run the app on the same computer:

   ```sh
   cd pantry-macros
   npm install
   cp .env.example .env
   npm start
   ```

   It prints two addresses: one for this computer and one for your phone on the same Wi-Fi. If the phone cannot connect, allow Node through the computer's firewall.

For development with live reload, use `npm run dev` instead of `npm start`.

Without any AI running, typed or pasted lists and the built-in recipes still work. Photo uploads stay on the phone and say "Start Ollama or LM Studio, then retry".

Checks:

```sh
npm test                                        # parsing, recipe fitting, schemas, retry, local AI errors
npm run typecheck
node tests/e2e/flow.mjs http://localhost:5173   # with `npm run dev` running; needs Playwright
```

## Environment variables

Put these in `pantry-macros/.env`. Only the server reads them; nothing reaches the phone.

| Variable | Default | What it does |
| --- | --- | --- |
| `AI_PROVIDER` | `local` | `local` uses the AI on your computer. `anthropic` uses Claude. `none` turns photo reading off. |
| `LOCAL_AI_URL` | `http://localhost:11434/v1` | Where your local AI listens. LM Studio's server is `http://localhost:1234/v1`. |
| `LOCAL_AI_MODEL` | `qwen2.5vl:7b` | The vision model to use. It must be able to see images. |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | none | Only for `AI_PROVIDER=anthropic`. |
| `FDC_API_KEY` | none | Optional USDA FoodData Central key for live nutrition lookups. Without it the app uses its bundled USDA values and Open Food Facts. |

## Deploy

With the local AI, the computer running Ollama is the server: keep `npm start` running there and open the printed phone address. A cloud host such as Vercel cannot reach the AI on your computer.

To host it online instead, deploy to Vercel with `AI_PROVIDER=anthropic` (or `none`): import the repository, set **Root Directory** to `pantry-macros`, and add the variables under Settings → Environment Variables. `vercel.json` sets the rest.

## Add to Home Screen

1. On your iPhone, open the phone address that `npm start` printed (or your deployed URL) in Safari.
2. Tap the Share button, then **Add to Home Screen**, then **Add**.
3. Open Pantry Macros from the Home Screen icon. Your pantry, saved recipes and lists stay on the phone.

Over plain `http://` on your Wi-Fi, iOS does not allow two things: keeping the screen awake in cook mode (the app tells you to turn off Auto-Lock instead) and opening without a connection. Both work from an `https://` address.
