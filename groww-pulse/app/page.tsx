"use client";

import { useMemo, useState } from "react";
import { buildPayload } from "@/lib/render";
import type { AnalysisResult } from "@/lib/types";

type ApproveResult = {
  status?: string;
  message?: string;
  error?: string;
  approval?: { approved_by: string; approved_at: string };
  actions?: { tool: string; status: string; subject?: string }[];
};

export default function Home() {
  const [csvText, setCsvText] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState("");
  const [approver, setApprover] = useState("");
  const [passcode, setPasscode] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [sending, setSending] = useState(false);
  const [approval, setApproval] = useState<ApproveResult | null>(null);
  const [rejected, setRejected] = useState(false);
  const [showPayload, setShowPayload] = useState(false);

  const payload = useMemo(() => (result ? buildPayload(result) : null), [result]);

  async function onFile(f: File | undefined) {
    if (!f) return;
    setFileName(f.name);
    setCsvText(await f.text());
  }

  async function analyze(useSample: boolean) {
    setLoading(true);
    setError("");
    setResult(null);
    setApproval(null);
    setRejected(false);
    setReviewed(false);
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

  const canApprove = reviewed && approver.trim().length > 1 && !sending && !approval?.status;

  return (
    <main>
      <header className="hero">
        <div className="eyebrow">Milestone 5 · Product + Support workflow</div>
        <h1>Review Pulse</h1>
        <p className="lede">
          Turns Groww Play Store reviews into a weekly product pulse and a clear fee explainer for support.
          Nothing is saved or drafted until a person approves it.
        </p>
        <ol className="steps">
          <li>Load reviews</li>
          <li>Find themes and fee confusion</li>
          <li>Generate pulse and explainer</li>
          <li className="gate">Approve</li>
          <li>Append to Doc + Gmail draft</li>
        </ol>
      </header>

      <section className="card">
        <h2><span className="num">1</span>Load reviews</h2>
        <p className="muted">Upload a CSV with <code>date</code>, <code>rating</code> and <code>review_text</code> columns (8–12 weeks), or use the sample.</p>
        <div className="row">
          <label className="file">
            <input type="file" accept=".csv" onChange={(e) => onFile(e.target.files?.[0])} />
            {fileName ? fileName : "Choose CSV file"}
          </label>
          <button disabled={!csvText || loading} onClick={() => analyze(false)}>Analyze my CSV</button>
          <button className="secondary" disabled={loading} onClick={() => analyze(true)}>Use sample (3,013 Groww reviews)</button>
        </div>
        <div className="row">
          <input className="text" type="password" placeholder="Owner passcode (optional)" value={passcode} onChange={(e) => setPasscode(e.target.value)} autoComplete="off" />
          <span className="muted small">Without it, you see saved results and a simulated Doc + Gmail step.</span>
        </div>
        {loading && <p className="loading">Reading reviews and writing outputs. This takes 20–40 seconds…</p>}
        {error && <p className="error">{error}</p>}
      </section>

      {result && (
        <>
          {result.warnings.length > 0 && (
            <div className="notice">{result.warnings.map((w, i) => <p key={i}>{w}</p>)}</div>
          )}

          <section className="card">
            <h2><span className="num">2</span>Review intelligence</h2>
            <p className="muted">
              {result.reviewWindow.total.toLocaleString()} reviews · {result.reviewWindow.from} to {result.reviewWindow.to} · avg {result.reviewWindow.avgRating}★
              {result.mode === "demo" ? " · saved results" : " · AI run"}
            </p>
            <table>
              <thead><tr><th>#</th><th>Theme</th><th className="r">Reviews</th><th className="r">Share</th><th className="r">Avg ★</th></tr></thead>
              <tbody>
                {result.themes.map((t, i) => (
                  <tr key={t.name} className={i < 3 ? "top" : ""}>
                    <td>{i + 1}</td>
                    <td><strong>{t.name}</strong>{i < 3 && <span className="pill">Top 3</span>}<div className="muted small">{t.description}</div></td>
                    <td className="r">{t.count}</td>
                    <td className="r">{t.share}%</td>
                    <td className="r">{t.avgRating}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <h3>Real user quotes</h3>
            {result.quotes.map((q, i) => (
              <blockquote key={i}>“{q.text}”<cite>{q.rating}★ · {q.date} · {q.theme}</cite></blockquote>
            ))}
            <div className="fee">
              <div className="eyebrow">Recurring fee confusion</div>
              <strong>{result.feeIssue.name}</strong>
              <p>{result.feeIssue.whatUsersThink}</p>
              <blockquote>“{result.feeIssue.evidenceQuote}”</blockquote>
            </div>
          </section>

          <div className="two">
            <section className="card">
              <h2><span className="num">3a</span>Weekly product pulse</h2>
              <p className="muted small">{result.pulseWordCount} / 250 words · internal</p>
              <pre className="md">{result.pulseMarkdown}</pre>
            </section>
            <section className="card">
              <h2><span className="num">3b</span>Fee explainer</h2>
              <p className="muted small">Reusable support snippet · neutral, facts only</p>
              <h3>{result.explainerTitle}</h3>
              <ul className="bullets">{result.explanationBullets.map((b, i) => <li key={i}>{b}</li>)}</ul>
              <p className="small"><strong>Sources</strong></p>
              <ul className="small">{result.sourceLinks.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.title}</a></li>)}</ul>
              <p className="small muted">Last checked: {result.lastChecked}</p>
            </section>
          </div>

          <section className="card gatecard">
            <h2><span className="num">4</span>Approval required</h2>
            <p>If you approve, these two actions will run:</p>
            <ol>
              <li><strong>Append to Google Doc</strong>: date, top themes, weekly pulse, fee issue, explanation bullets, source links.</li>
              <li><strong>Create Gmail draft</strong> (not sent): “{payload?.email_subject}”</li>
            </ol>
            <button className="linkbtn" onClick={() => setShowPayload((s) => !s)}>
              {showPayload ? "Hide" : "Show"} exact data that will be sent
            </button>
            {showPayload && <pre className="json">{JSON.stringify(payload, null, 2)}</pre>}

            {!approval?.status && !rejected && (
              <div className="approve">
                <label className="check">
                  <input type="checkbox" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} />
                  I have reviewed the pulse and the fee explainer.
                </label>
                <input className="text" placeholder="Your name (approver)" value={approver} onChange={(e) => setApprover(e.target.value)} />
                <div className="row">
                  <button disabled={!canApprove} onClick={approve}>{sending ? "Sending…" : "Approve and run"}</button>
                  <button className="secondary" onClick={() => setRejected(true)}>Reject</button>
                </div>
              </div>
            )}
            {rejected && <p className="notice">Rejected. Nothing was saved or drafted.</p>}
            {approval && (
              <div className={approval.error ? "error" : "success"}>
                <p><strong>{approval.error ?? approval.message}</strong></p>
                {approval.approval && <p className="small">Approved by {approval.approval.approved_by} at {new Date(approval.approval.approved_at).toLocaleString()}</p>}
                {approval.actions && (
                  <ul className="small">{approval.actions.map((a) => <li key={a.tool}><code>{a.tool}</code>: {a.status}</li>)}</ul>
                )}
              </div>
            )}
          </section>
        </>
      )}

      <footer className="muted small">
        Student project for the NextLeap PM Fellowship. Not affiliated with Groww. Reviews are public Play Store reviews, used without usernames.
      </footer>
    </main>
  );
}
