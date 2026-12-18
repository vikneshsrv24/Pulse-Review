import { NextResponse } from "next/server";
import type { ApprovalPayload } from "@/lib/types";
import { passcodeOk, rateLimited } from "@/lib/guard";

export const runtime = "nodejs";

// THE APPROVAL GATE.
// This is the only route that talks to outside tools. It refuses unless the request carries
// an explicit approval made by a person clicking "Approve" in the app.
// After approval it calls the Make webhook, which (1) appends the entry to a Google Doc and
// (2) creates a Gmail draft. The email is never sent automatically.
export async function POST(req: Request) {
  if (rateLimited(req, "approve", 10)) {
    return NextResponse.json({ error: "Too many approvals from this device. Try again in an hour." }, { status: 429 });
  }
  const body = (await req.json().catch(() => null)) as {
    approved?: boolean;
    approvedBy?: string;
    passcode?: string;
    payload?: ApprovalPayload;
  } | null;

  if (!body?.approved || !body.approvedBy?.trim()) {
    return NextResponse.json({ error: "Not approved. Nothing was saved or drafted." }, { status: 403 });
  }
  const p = body.payload;
  if (!p?.weekly_pulse || !p.explanation_bullets?.length) {
    return NextResponse.json({ error: "Missing outputs. Run the analysis first." }, { status: 400 });
  }

  const approval = { approved_by: body.approvedBy.trim(), approved_at: new Date().toISOString() };
  const webhook = process.env.MAKE_WEBHOOK_URL;

  const owner = passcodeOk(body.passcode);

  if (!webhook || !owner) {
    return NextResponse.json({
      status: "simulated",
      message: !webhook
        ? "Approved. MAKE_WEBHOOK_URL is not set, so the Doc append and Gmail draft were simulated."
        : "Approved (demo). Without the owner passcode, the Doc append and Gmail draft are simulated.",
      approval,
      actions: [
        { tool: "google_docs.append", status: "simulated" },
        { tool: "gmail.create_draft", status: "simulated", subject: p.email_subject },
      ],
    });
  }

  let res: Response;
  try {
    res = await fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...p,
      top_themes_text: p.top_themes.map((t, i) => `${i + 1}. ${t}`).join("\n"),
      explanation_bullets_text: p.explanation_bullets.map((b) => `• ${b}`).join("\n"),
      source_links_text: p.source_links.join("\n"),
      ...approval,
    }),
    });
  } catch (e) {
    return NextResponse.json({ error: `Could not reach Make: ${(e as Error).message}` }, { status: 502 });
  }
  const text = await res.text();
  if (!res.ok) {
    return NextResponse.json({ error: `Make returned ${res.status}: ${text.slice(0, 200)}` }, { status: 502 });
  }
  return NextResponse.json({
    status: "done",
    message: "Approved. Entry appended to the Google Doc and Gmail draft created (not sent).",
    approval,
    actions: [
      { tool: "google_docs.append", status: "sent to Make" },
      { tool: "gmail.create_draft", status: "sent to Make", subject: p.email_subject },
    ],
    make_response: text.slice(0, 200),
  });
}
