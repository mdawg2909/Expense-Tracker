import { handle } from "../server/handler";
import { modelFromEnv } from "../server/models";

// What this endpoint uses of Vercel's Node request and response. Typed here
// rather than through @vercel/node, which pulls in vulnerable build tooling.
interface VercelRequest { method?: string; body: unknown }
interface VercelResponse {
  setHeader(name: string, value: string): unknown;
  status(code: number): { json(body: unknown): unknown };
}

// The one serverless endpoint. Keys live in the environment, never the client.
export default async function pantry(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.status(405).json({ error: { code: "bad_request", message: "Use POST.", fix: "Send a JSON body to this endpoint." } });
    return;
  }
  const result = await handle(req.body, {
    model: modelFromEnv(process.env),
    fdcKey: process.env.FDC_API_KEY,
  });
  res.status(result.status).json(result.body);
}
