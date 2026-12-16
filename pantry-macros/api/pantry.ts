import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handle } from "../server/handler";
import { modelFromEnv } from "../server/models";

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
