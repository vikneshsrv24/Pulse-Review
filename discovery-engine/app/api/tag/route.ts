import { NextResponse } from "next/server";
import config from "../../../config/steps.json";
import { redact } from "../../../lib/clean.ts";
import { QuotaError, tagBatch } from "../../../lib/gemini.ts";
import { rateLimited } from "../../../lib/limit.ts";
import type { Step } from "../../../lib/types.ts";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_COMMENTS = 10;
const say = (error: string, status: number) => NextResponse.json({ error }, { status });

// Tags comments a visitor pastes in, with the same prompt and checks as the full run. Nothing is stored.
export async function POST(req: Request) {
  const steps = config.steps as Step[];
  if (!steps.length || !process.env.GEMINI_API_KEY) return say("Live tagging isn't switched on yet.", 503);
  if (rateLimited(req, 15)) return say("That's 15 runs this hour. Please try again later.", 429);

  const body = (await req.json().catch(() => null)) as { text?: unknown } | null;
  const lines = typeof body?.text === "string" ? body.text.split("\n").map((l) => redact(l)).filter(Boolean) : [];
  if (!lines.length) return say("Paste at least one comment.", 400);
  if (lines.length > MAX_COMMENTS) return say(`Paste up to ${MAX_COMMENTS} comments, one per line.`, 400);
  if (lines.some((l) => l.length > 1800)) return say("Keep each comment under 1,800 characters.", 400);

  const items = lines.map((text, n) => ({ id: String(n + 1), text }));
  try {
    const { tags, missing } = await tagBatch(items, steps, 1);
    return NextResponse.json({ results: tags.map((t) => ({ ...t, text: items[Number(t.id) - 1].text })), missing });
  } catch (e) {
    console.error(e);
    return e instanceof QuotaError ? say("Today's free AI limit is used up. The saved results still work.", 429) : say("The AI didn't answer properly. Please try again.", 502);
  }
}
