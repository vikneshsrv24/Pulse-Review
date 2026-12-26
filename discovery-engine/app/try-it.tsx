"use client";

import { useState } from "react";
import type { CheckedTag, Step } from "../lib/types.ts";

type Row = CheckedTag & { text: string };
const OUTCOME: Record<string, string> = { settled: "Works", stuck: "Stuck", unclear: "Doesn’t say" };

export default function TryIt({ steps }: { steps: Step[] }) {
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true); setNote(""); setRows([]);
    try {
      const res = await fetch("/api/tag", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRows(data.results);
      if (data.missing.length) setNote(`The AI skipped ${data.missing.length} of your comments. Run them again.`);
    } catch (e) {
      setNote((e as Error).message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <label className="stack-s">
        <span className="body-md">Paste up to 10 comments, one per line. They aren’t saved here, but they are sent to Google’s Gemini, so leave out names and phone numbers.</span>
        <textarea className="field" rows={5} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <button className="btn" disabled={busy || !text.trim()} onClick={run}>{busy ? "Tagging…" : "Tag these comments"}</button>
      {note && <p className="note" role="status">{note}</p>}
      {rows.length > 0 && (
        <div className="scroll">
          <table>
            <thead><tr><th>Comment</th><th>Outcome</th><th>Step</th><th>Why</th><th>How sure</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.text}</td>
                  {r.relevant ? (
                    <><td>{OUTCOME[r.outcome]}</td><td>{steps.find((s) => s.key === r.step)?.name ?? "No step fits"}</td><td>{r.reason || "Not said"}</td><td>{r.confidence}</td></>
                  ) : <td colSpan={4}>Not about sharing money</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
