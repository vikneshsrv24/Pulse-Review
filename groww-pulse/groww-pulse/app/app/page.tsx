"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { buildPayload } from "@/lib/render";
import type { AnalysisResult } from "@/lib/types";

type ApproveResult = {
  status?: string;
  message?: string;
  error?: string;
  approval?: { approved_by: string; approved_at: string };
  actions?: { tool: string; status: string }[];
};

const STEPS = ["Load", "Insights", "Outputs", "Approve"];

// Shows the Markdown pulse as clean text: headings, quotes and lines, no raw # or > symbols.
function renderPulseLines(md: string) {
  return md.split("\n").map((line, i) => {
    const t = line.replace(/\*\*/g, "");
    if (!t.trim()) return null;
    if (t.startsWith("## ")) return <p key={i} className="pl-h2">{t.slice(3)}</p>;
    if (t.startsWith("# ")) return <p key={i} className="pl-h1">{t.slice(2)}</p>;
    if (t.startsWith("> ")) return <p key={i} className="pl-q">{t.slice(2)}</p>;
    return <p key={i} className="pl-p">{t}</p>;
  });
}

function isoWeek(dateStr: string) {
  const d = new Date(dateStr + "T00:00:00Z");
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const firstThu = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((d.getTime() - firstThu.getTime()) / 86400000 - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7);
}

const monthYear = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

export default function Workspace() {
  const [csvText, setCsvText] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState(0);
  const [passcode, setPasscode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [tab, setTab] = useState<"pulse" | "explainer">("pulse");
  const [showData, setShowData] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [approver, setApprover] = useState("");
  const [sending, setSending] = useState(false);
  const [approval, setApproval] = useState<ApproveResult | null>(null);
  const [rejected, setRejected] = useState(false);

  const payload = useMemo(() => (result ? buildPayload(result) : null), [result]);
  const feeIdx = result ? result.themes.findIndex((t) => /charg|fee|brokerage/i.test(t.name)) : -1;
  const max = result ? Math.max(1, ...result.themes.map((t) => t.count)) : 1;

  const done = Boolean(approval?.status) || rejected;
  const current = !result ? 0 : done ? 4 : reviewed ? 3 : tab === "explainer" ? 2 : 1;

  async function onFile(f?: File) {
    if (!f) return;
    const text = await f.text();
    setFileName(f.name);
    setRows(Math.max(0, text.trim().split(/\r?\n/).length - 1));
    setCsvText(text);
  }

  async function analyze(useSample: boolean) {
    setLoading(true);
    setError("");
    setResult(null);
    setApproval(null);
    setRejected(false);
    setReviewed(false);
    setShowData(false);
    setTab("pulse");
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(useSample ? { useSample: true, passcode } : { csvText, passcode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analysis failed");
      setResult(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function approve() {
    if (!payload) return;
    setSending(true);
    try {
      const res = await fetch("/api/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approved: true, approvedBy: approver, passcode, payload }),
      });
      setApproval(await res.json());
    } catch (e) {
      setApproval({ error: (e as Error).message });
    } finally {
      setSending(false);
    }
  }

  const canApprove = Boolean(result) && reviewed && approver.trim().length > 1 && !sending && !done;

  return (
    <div className="ws">
      {/* Left rail */}
      <aside className="rail">
        <div className="rail-top">
          <div className="rail-brand">
            <Link href="/" className="brand h-md">Review Pulse</Link>
          </div>

          <nav aria-label="Workflow steps">
            <ol className="stepper">
              {STEPS.map((s, i) => (
                <li key={s} className={i === current ? "now" : i < current ? "done" : ""}>{s}</li>
              ))}
            </ol>
          </nav>

          <div className="controls">
            <label className="drop">
              <input type="file" accept=".csv" onChange={(e) => onFile(e.target.files?.[0])} />
              <span className="label-sm">{fileName || "Choose a reviews CSV"}</span>
              <span className="mono-sm dim">{fileName ? `${rows.toLocaleString("en-IN")} rows` : "date, rating, review_text"}</span>
            </label>
            <button className="btn full" disabled={!csvText || loading} onClick={() => analyze(false)}>
              {loading ? "Analyzing…" : "Analyze"}
            </button>
            <button className="linkbtn" disabled={loading} onClick={() => analyze(true)}>Use sample data</button>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, paddingTop: 8 }}>
              <span className="label-sm dim">Owner passcode</span>
              <input
                className="field mono"
                type="password"
                autoComplete="off"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
              />
            </label>
          </div>
        </div>
        <div className="mono-sm dim">
          {result ? `${result.reviewWindow.from} → ${result.reviewWindow.to}` : "8–12 weeks of reviews"}
        </div>
      </aside>

      {/* Centre */}
      <main className="centre">
        <header className="centre-head">
          <h1 className="h-lg">Insights</h1>
          {result && <span className="mono-sm dim">{result.reviewWindow.total.toLocaleString("en-IN")} reviews analyzed</span>}
        </header>

        {error && <div className="note"><p>{error}</p></div>}
        {result && result.warnings.length > 0 && (
          <div className="note">{result.warnings.map((w, i) => <p key={i} className="body-md">{w}</p>)}</div>
        )}

        {!result && (
          <div className="card empty">
            <h2 className="h-md">{loading ? "Reading the reviews…" : "No reviews loaded yet"}</h2>
            <p className="body-md dim">
              {loading
                ? "Finding themes, checking quotes and writing the drafts. This usually takes 20 to 60 seconds."
                : "Upload a CSV on the left and press Analyze, or choose Use sample data to try it with 3,013 real Play Store reviews."}
            </p>
          </div>
        )}

        {result && (
          <>
            <section aria-label="Top 3 themes" className="tiles">
              {result.themes.slice(0, 3).map((t, i) => (
                <article key={t.name} className={`card tile ${i === feeIdx ? "hot edge" : ""}`}>
                  <span className="label-sm dim">{t.name}</span>
                  <span className="mono-lg">{t.count}</span>
                  <span className="mono-sm dim">{t.share}% · avg {t.avgRating}★</span>
                </article>
              ))}
            </section>

            <section className="card pad">
              <h2 className="title" style={{ marginBottom: 16 }}>All {result.themes.length} themes</h2>
              <div className="bars">
                {result.themes.map((t, i) => (
                  <div key={t.name} className={`bar-row ${i === feeIdx ? "hot" : ""}`}>
                    <span className="body-md bar-name">{t.name}</span>
                    <div className="bar-track"><div className="bar-fill" style={{ width: `${(t.count / max) * 100}%` }} /></div>
                    <span className="mono bar-num">{t.count}</span>
                  </div>
                ))}
              </div>
            </section>

            <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div className="row-between">
                <h2 className="title">What users say</h2>
                <span className="mono-sm dim">Checked against the CSV</span>
              </div>
              <div className="quotes">
                {result.quotes.map((q, i) => (
                  <article key={i} className="card quote">
                    <div>
                      <div className="mono-sm dim">{q.rating}/5 stars · {monthYear(q.date)}</div>
                      <p>“{q.text}”</p>
                    </div>
                    <span className="mono-sm dim">Theme: {q.theme}</span>
                  </article>
                ))}
              </div>
            </section>

            <article className="card fee edge">
              <span className="mono-sm" style={{ color: "var(--verm-ink)" }}>Fee confusion</span>
              <h2 className="h-md">{result.feeIssue.name}</h2>
              <p className="body-md dim">{result.feeIssue.whatUsersThink}</p>
              <blockquote className="title serif">“{result.feeIssue.evidenceQuote}”</blockquote>
            </article>
          </>
        )}
      </main>

      {/* Right panel */}
      <aside className="panel">
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <header className="panel-head">
            <h2 className="h-md">Ready to send</h2>
            {result && <span className="mono-sm dim">Week {isoWeek(result.date)}</span>}
          </header>

          {!result ? (
            <p className="body-md dim" style={{ margin: 0 }}>The weekly pulse and the fee explainer appear here once the reviews are analyzed.</p>
          ) : (
            <>
              <div className="tabs" role="tablist" aria-label="Drafts">
                <button role="tab" aria-selected={tab === "pulse"} className={`tab ${tab === "pulse" ? "on" : ""}`} onClick={() => setTab("pulse")}>Weekly pulse</button>
                <button role="tab" aria-selected={tab === "explainer"} className={`tab ${tab === "explainer" ? "on" : ""}`} onClick={() => setTab("explainer")}>Fee explainer</button>
              </div>

              {tab === "pulse" ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <div className="row-between">
                    <span className="mono-sm dim">Product update draft</span>
                    <span className={`mono-sm ${result.pulseWordCount > 250 ? "verm" : ""}`}>{result.pulseWordCount} / 250</span>
                  </div>
                  <div className="draft">{renderPulseLines(result.pulseMarkdown)}</div>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <div className="row-between">
                    <span className="mono-sm dim">Support snippet</span>
                    <span className="mono-sm dim">Checked {result.lastChecked}</span>
                  </div>
                  <div className="draft">
                    <strong>{result.explainerTitle}</strong>
                    <ul style={{ marginTop: 8 }}>{result.explanationBullets.map((b, i) => <li key={i}>{b}</li>)}</ul>
                    <div className="src mono-sm">
                      {result.sourceLinks.map((s) => (
                        <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="dim">{s.title}</a>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <section aria-label="Approval" className="approval">
          <div className="row-between rule">
            <span className="mono-sm" style={{ fontWeight: 600 }}>Approval required</span>
            {result && <button className="linkbtn" onClick={() => setShowData((s) => !s)}>{showData ? "Hide data" : "View data"}</button>}
          </div>
          <ul>
            <li>Append to Google Doc</li>
            <li>Create Gmail draft (not sent)</li>
          </ul>
          {showData && payload && <pre className="json">{JSON.stringify(payload, null, 2)}</pre>}

          {!done && (
            <>
              <label className="check">
                <input type="checkbox" disabled={!result} checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} />
                <span className="label-sm">I have reviewed this</span>
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span className="label-sm">Reviewer name</span>
                <input className="field" placeholder="Your name" disabled={!result} value={approver} onChange={(e) => setApprover(e.target.value)} />
              </label>
              <div className="btn-pair">
                <button className="btn blue" disabled={!canApprove} onClick={approve}>{sending ? "Sending…" : "Approve and run"}</button>
                <button className="btn ghost" disabled={!result || sending} onClick={() => setRejected(true)}>Reject</button>
              </div>
            </>
          )}

          {rejected && <div className="result"><p className="body-md"><strong>Rejected.</strong> Nothing was saved or drafted.</p></div>}
          {approval && (
            <div className={`result ${approval.error ? "err" : ""}`}>
              <p className="body-md"><strong>{approval.error ?? approval.message}</strong></p>
              {approval.approval && (
                <p className="mono-sm">{approval.approval.approved_by} · {new Date(approval.approval.approved_at).toLocaleString("en-IN")}</p>
              )}
            </div>
          )}
        </section>
      </aside>
    </div>
  );
}
