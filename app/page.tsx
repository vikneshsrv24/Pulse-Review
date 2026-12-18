import Link from "next/link";
import { demoResult } from "@/lib/demo";

// Real, unedited Play Store reviews from the sample CSV (typos kept on purpose).
const BEFORE = [
  { stars: 1, text: "Too many hidden and high charges now." },
  { stars: 1, text: "The chart never opens in one go with this app, the chart opens after trying 5-6 times" },
  { stars: 1, text: "Worst customer support. App is not capable of showing the last 6 months data." },
  { stars: 1, text: "changing my withdraw account and still pending over 2 months. No service at all." },
  { stars: 2, text: "brokereg charges more.. collected. please decrease tha charges" },
  { stars: 1, text: "app is very good easy to use.but one major problem is there hanging." },
];
const TILTS = ["tilt-a", "tilt-b", "tilt-c", "tilt-d", "tilt-e", "tilt-f"];
const SHORT: Record<string, string> = {
  "App bugs: charts, lag, hanging": "App bugs",
  "Charges and brokerage": "Charges",
  "Customer support not responding": "Support",
  "Money stuck: withdrawals, US stocks": "Money stuck",
  "Order execution: stop-loss, slippage": "Order execution",
};

export default function Landing() {
  const d = demoResult();
  const max = Math.max(...d.themes.map((t) => t.count));
  const github = process.env.NEXT_PUBLIC_GITHUB_URL;

  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <Link href="/" className="brand h-md">Review Pulse</Link>
          <nav className="nav" aria-label="Primary">
            <a className="plain" href="#how-it-works">How it works</a>
            <a className="plain" href="#what-it-found">What it found</a>
            <Link className="btn" href="/app">Open the app</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="wrap hero">
          <div className="hero-inner">
            <h1 className="display">“brokrage is 20 but other charges will take all your profits”</h1>
            <p className="mono-sm dim">2-star review, October 2026</p>
            <p>
              {d.reviewWindow.total.toLocaleString("en-IN")} reviews like this one. Review Pulse reads them so your product and
              support teams don&apos;t have to.
            </p>
            <Link className="btn" href="/app">See this week&apos;s pulse <span aria-hidden>→</span></Link>
          </div>
        </section>

        <section className="band">
          <div className="wrap ba">
            <div>
              <span className="mono-sm">Before</span>
              <div className="stack">
                {BEFORE.map((r, i) => (
                  <article key={i} className={`card snip ${TILTS[i]}`}>
                    <div className="mono-sm dim">{r.stars}/5 stars</div>
                    <p>“{r.text}”</p>
                  </article>
                ))}
              </div>
            </div>
            <div className="arrow" aria-hidden>→</div>
            <div>
              <span className="mono-sm">After</span>
              <article className="card after" style={{ marginTop: 16 }}>
                <header>
                  <h2 className="h-md">Weekly product pulse</h2>
                  <span className="mono-sm dim">{d.pulseWordCount} / 250 words</span>
                </header>
                <div className="tiles3">
                  {d.themes.slice(0, 3).map((t, i) => (
                    <div key={t.name} className={`tile-s ${i === 1 ? "edge" : ""}`}>
                      <div className={`mono ${i === 1 ? "verm" : ""}`}>{t.count}</div>
                      <div className="label-sm dim">{SHORT[t.name] ?? t.name}</div>
                    </div>
                  ))}
                </div>
                <div>
                  <span className="mono-sm dim">3 action ideas</span>
                  <ul style={{ marginTop: 8 }}>
                    {d.pulse.actions.map((a) => <li key={a}>{a}</li>)}
                  </ul>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section id="what-it-found" className="wrap section">
          <div className="inner">
            <div>
              <h2 className="h-lg">What it found</h2>
              <p className="body-md dim" style={{ margin: "4px 0 0" }}>
                Top complaint themes in {d.reviewWindow.total.toLocaleString("en-IN")} Play Store reviews, 12 weeks to December 2026.
              </p>
            </div>
            <div className="card pad bars">
              {d.themes.map((t, i) => (
                <div key={t.name} className={`bar-row ${i === 1 ? "hot" : ""}`}>
                  <span className="label bar-name">
                    {SHORT[t.name] ?? t.name}
                    {i === 1 && <span className="label-sm" style={{ display: "block", color: "var(--verm)", fontWeight: 500 }}>The fee people misunderstand most</span>}
                  </span>
                  <div className="bar-track"><div className="bar-fill" style={{ width: `${(t.count / max) * 100}%` }} /></div>
                  <span className="mono bar-num">{t.count}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="wrap section">
          <div className="inner" style={{ maxWidth: 768 }}>
            <h2 className="h-lg">How it works</h2>
            <ol className="timeline">
              <li>
                <h3 className="title">Load reviews</h3>
                <p className="body-md dim">Upload a CSV of 8 to 12 weeks of app-store reviews, or use the sample of 3,013 real ones.</p>
              </li>
              <li>
                <h3 className="title">Find the themes</h3>
                <p className="body-md dim">The AI groups complaints into up to five themes and spots the charge users misunderstand. The app then counts every theme itself.</p>
              </li>
              <li>
                <h3 className="title">Write the update and the explainer</h3>
                <p className="body-md dim">A weekly product update under 250 words, and six plain bullets that support can paste to any confused user.</p>
              </li>
              <li className="last">
                <h3 className="title">Approve</h3>
                <p className="body-md dim">A person checks it and signs off. Only then is it added to a Google Doc and drafted in Gmail. Nothing is sent.</p>
              </li>
            </ol>
          </div>
        </section>

        <section className="wrap section" style={{ borderBottom: 0 }}>
          <div className="inner">
            <h2 className="h-lg">Built to be trusted</h2>
            <div className="grid2">
              <div className="card pad">
                <span className="mono-sm dim">Counted by code</span>
                <p className="body-md">The AI suggests the themes. The app counts the matching reviews itself, so every number can be checked.</p>
              </div>
              <div className="card pad">
                <span className="mono-sm dim">Quotes checked</span>
                <p className="body-md">Every quote is matched word for word against the uploaded reviews. If the AI changed a word, the real text is used instead.</p>
              </div>
              <div className="card pad">
                <span className="mono-sm dim">Retries itself</span>
                <p className="body-md">When the AI is busy or sends back broken data, the app waits, repairs it and asks again. If it still fails, it shows saved results.</p>
              </div>
              <div className="card pad">
                <span className="mono-sm dim">Nothing sent without you</span>
                <p className="body-md">No Google Doc is edited and no Gmail draft is created until a reviewer ticks the box, signs and approves.</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="foot">
        <div className="wrap">
          <span className="title serif">Review Pulse</span>
          {github && <a className="label dim" href={github} target="_blank" rel="noreferrer">GitHub</a>}
        </div>
      </footer>
    </>
  );
}
