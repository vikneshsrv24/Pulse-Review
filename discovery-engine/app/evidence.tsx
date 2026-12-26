"use client";

import { useState } from "react";
import type { Step } from "../lib/types.ts";

export type Quote = {
  quote: string; reason: string; outcome: string; step: string; group: string;
  source: string; product: string; date: string; rating: number | null; url: string;
};

const PAGE = 12;

export default function Evidence({ quotes, steps }: { quotes: Quote[]; steps: Step[] }) {
  const [step, setStep] = useState("all");
  const [outcome, setOutcome] = useState("stuck");
  const [shown, setShown] = useState(PAGE);
  const hits = quotes.filter((q) => (step === "all" || q.step === step) && (outcome === "all" || q.outcome === outcome));
  const change = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLSelectElement>) => { set(e.target.value); setShown(PAGE); };
  return (
    <>
      <div className="filters">
        <label>Step
          <select className="field" value={step} onChange={change(setStep)}>
            <option value="all">All steps</option>
            {steps.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}
            <option value="none">No step fits</option>
          </select>
        </label>
        <label>Outcome
          <select className="field" value={outcome} onChange={change(setOutcome)}>
            <option value="stuck">Stuck</option><option value="settled">Works</option><option value="unclear">Doesn’t say</option><option value="all">All</option>
          </select>
        </label>
        <span className="mono-sm dim" aria-live="polite">{hits.length.toLocaleString("en-IN")} comments</span>
      </div>
      <div className="quotes">
        {hits.slice(0, shown).map((q, i) => (
          <article key={q.url + i} className="card pad">
            <blockquote>“{q.quote}”</blockquote>
            {q.reason && <p className="body-md">{q.reason}</p>}
            <a className="body-md dim" href={q.url} target="_blank" rel="noreferrer">{q.rating ? `${q.rating}-star review` : "Source"}{q.date && `, ${q.date}`}</a>
          </article>
        ))}
      </div>
      {hits.length > shown && <button className="btn ghost" onClick={() => setShown(shown + PAGE)}>Show more</button>}
    </>
  );
}
