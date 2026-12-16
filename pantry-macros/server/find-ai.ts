/** npm run find-ai: lists the AI apps running on this computer and the models they offer. */
import { choose, findLocalAi } from "./detect";

const found = await findLocalAi();
if (!found.length) {
  console.log(`No AI app is answering on this computer.

Checked Ollama, LM Studio, Jan, GPT4All, KoboldCpp, text-generation-webui, llama.cpp, LocalAI, vLLM, Foundry Local\nand every other port open on this computer.\nOpen your AI app and turn on its local server or API (often under Settings, Developer or API), then run this again.\nAn app that only offers its own chat window cannot be used by other apps.
Copilot and the AI built into Windows (Phi Silica on Copilot+ PCs) cannot be used by other apps this way.`);
  process.exit(1);
}
for (const e of found) {
  console.log(`\n${e.app} at ${e.baseUrl}`);
  if (!e.models.length) console.log("  no models loaded");
  for (const m of e.models) console.log(`  ${m.id}${m.vision === true ? "   can read photos" : m.vision === false ? "   text only" : ""}`);
}
const pick = choose(found);
if (pick) {
  console.log(`\nPantry Macros will use ${pick.model.id} from ${pick.endpoint.app}.`);
  if (pick.model.vision !== true) console.log("It may not be able to see photos. Typed lists and Scan Text still work; for photos, add a vision model such as qwen2.5vl:7b.");
}
