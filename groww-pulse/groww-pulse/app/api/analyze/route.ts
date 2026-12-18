import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { analyzeWithAI } from "@/lib/analyze";
import { demoResult } from "@/lib/demo";
import { parseReviews } from "@/lib/reviews";
import { MAX_CSV_BYTES, passcodeOk, rateLimited } from "@/lib/guard";

export const runtime = "nodejs";
export const maxDuration = 60;

// Step 1-3: read the CSV, find themes and the fee confusion, write the pulse and the explainer.
// Nothing is saved or sent here. That only happens in /api/approve, after a person clicks Approve.
export async function POST(req: Request) {
  if (rateLimited(req, "analyze", 20)) {
    return NextResponse.json({ error: "Too many runs from this device. Try again in an hour." }, { status: 429 });
  }
  const { csvText, useSample, passcode } = (await req.json().catch(() => ({}))) as {
    csvText?: string;
    useSample?: boolean;
    passcode?: string;
  };
  if (csvText && csvText.length > MAX_CSV_BYTES) {
    return NextResponse.json({ error: "CSV is too large. Keep it under 2 MB (about 12 weeks of reviews)." }, { status: 413 });
  }

  let csv = csvText;
  if (!csv || useSample) {
    csv = await readFile(path.join(process.cwd(), "public", "sample", "groww_reviews.csv"), "utf8");
  }
  const reviews = parseReviews(csv);
  if (reviews.length < 50) {
    return NextResponse.json({ error: "Need at least 50 reviews with date, rating and review_text columns." }, { status: 400 });
  }

  if (!process.env.GEMINI_API_KEY) {
    const demo = demoResult();
    demo.warnings.push("Demo mode: no GEMINI_API_KEY is set, so saved results from the sample CSV are shown.");
    return NextResponse.json(demo);
  }
  if (!passcodeOk(passcode)) {
    const demo = demoResult();
    demo.warnings.push("Showing saved results from the sample CSV. Live AI runs need the owner passcode.");
    return NextResponse.json(demo);
  }

  try {
    return NextResponse.json(await analyzeWithAI(reviews));
  } catch (e) {
    const demo = demoResult();
    demo.warnings.push(`AI call failed (${(e as Error).message.slice(0, 160)}). Showing saved results from the sample CSV instead.`);
    return NextResponse.json(demo);
  }
}
