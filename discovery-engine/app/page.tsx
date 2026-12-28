import { readFileSync } from "node:fs";
import path from "node:path";
import Evidence, { type Quote } from "./evidence";
import TryIt from "./try-it";
import type { summarise } from "../lib/summary.ts";
import type { Step } from "../lib/types.ts";

type Results = {
  updated: string;
  counts: Record<string, { collected: number; unique: number; kept: number }>;
  steps: Step[];
  limitsCounted: boolean;
  summary: { since: string; blockedByLimits: number; recent: Summary; older: Summary; india: Summary; indiaFrom: string } | null;
  check: Record<"first" | "second", Record<"relevant" | "outcome" | "step", { n: number; agree: number }>>;
  evidence: Quote[];
};

export const dynamic = "force-static";
const n = (x: number) => x.toLocaleString("en-IN");
const SOURCES: Record<string, string> = {
  play_store: "Google Play", app_store: "App Store", youtube: "YouTube", reddit: "Reddit", hacker_news: "Hacker News", article: "Articles and forums",
};
const PRODUCTS: Record<string, string> = { splitwise: "Splitwise", gpay: "Google Pay", phonepe: "PhonePe", general: "Not one app" };

// Below this, one 5-star review can swing the adjusted column, so it is not shown.
const MIN_FOR_WEIGHTS = 100;
type Summary = ReturnType<typeof summarise>;

function Journey({ s, title, limitsCounted, store }: { s: Summary; title: string; limitsCounted: boolean; store: string }) {
  const max = Math.max(1, ...s.journey.flatMap((j) => [j.settled, j.stuck]));
  return (
    <div className="stack">
      <h3 className="h-md">{title}</h3>
      <p>Of {n(s.tagged)} Splitwise reviews on {store}, {n(s.relevant)} say something concrete about settling. In {n(s.settled)} it works, in {n(s.stuck)} it gets stuck, and {n(s.unclear)} don’t say. Another {n(s.pricingOnly)} only complain about {limitsCounted ? "price or adverts" : "price, adverts or free limits"}, so they are counted here and not below.</p>
      <div className="scroll">
        <table>
          <thead><tr><th>Step</th><th>Works <span className="key works" /></th><th>Stuck <span className="key stuck" /></th><th className="num">Share of stuck reviews</th><th className="num">Adjusted for star ratings</th></tr></thead>
          <tbody>
            {s.journey.map((j) => (
              <tr key={j.key}>
                <td>{j.name}</td>
                <td><span className="bar works" style={{ width: `${(j.settled / max) * 100}px` }} /> {n(j.settled)}</td>
                <td><span className="bar stuck" style={{ width: `${(j.stuck / max) * 100}px` }} /> {n(j.stuck)}</td>
                <td className="num">{j.stuckShare}%</td>
                <td className="num">{store !== "Google Play" ? "Not used" : s.stuck < MIN_FOR_WEIGHTS ? "Too few" : `${j.stuckShareWeighted}%`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Page() {
  const r = JSON.parse(readFileSync(path.join(process.cwd(), "public/data/results.json"), "utf8")) as Results;
  const rows = Object.entries(r.counts).sort((a, b) => b[1].kept - a[1].kept);
  const sum = (k: "collected" | "unique" | "kept") => rows.reduce((s, [, c]) => s + c[k], 0);
  const s = r.summary;

  return (
    <main className="wrap page">
      <header className="stack">
        <h1 className="display">Why do shared expenses stay open?</h1>
        <p className="lead">This engine reads public comments about splitting money, places each one on the journey from “I paid” to “everyone has paid me back”, and shows where settling stops.</p>
        <p className="mono-sm dim">Updated {r.updated}</p>
      </header>

      <section className="stack">
        <h2 className="h-lg">What it read</h2>
        <div className="tiles">
          <div className="card pad"><span className="mono-lg">{n(sum("collected"))}</span><p>public posts collected</p></div>
          <div className="card pad"><span className="mono-lg">{n(sum("unique"))}</span><p>left after removing repeats</p></div>
          <div className="card pad"><span className="mono-lg">{n(sum("kept"))}</span><p>could be about shared expenses</p></div>
        </div>
        <div className="scroll">
          <table>
            <thead><tr><th>Source</th><th>About</th><th className="num">Collected</th><th className="num">Kept</th></tr></thead>
            <tbody>
              {rows.map(([key, c]) => {
                const [source, product] = key.split("/");
                return <tr key={key}><td>{SOURCES[source]}</td><td>{PRODUCTS[product]}</td><td className="num">{n(c.collected)}</td><td className="num">{n(c.kept)}</td></tr>;
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="stack">
        <h2 className="h-lg">Where settling stops</h2>
        {!s ? (
          <div className="card pad"><p>The comments haven’t been tagged yet, so there is nothing to compare.</p></div>
        ) : (
          <>
            <p>{r.limitsCounted ? "In this report, a free limit that stops people adding an expense counts as stuck at “Split it”." : "In this report, complaints about price, adverts and free limits are kept apart from settling problems."}</p>
            <Journey store="Google Play" limitsCounted={r.limitsCounted} s={s.recent} title={`Last 6 months (since ${s.since})`} />
            <Journey store="the India App Store" limitsCounted={r.limitsCounted} s={s.india} title={`India only: App Store reviews since ${s.indiaFrom}`} />
            <Journey store="Google Play" limitsCounted={r.limitsCounted} s={s.older} title="Older reviews, which may describe problems already fixed" />
            {!r.limitsCounted && <p><strong>Side finding:</strong> in the last 6 months, {n(s.blockedByLimits)} Google Play reviews say a free limit stopped them adding an expense. An expense that was never added can’t be one that stays open, so these are kept out of the tables.</p>}
            <p className="body-md dim">Unhappy people write more reviews. The last column counts each star rating at its real size on Google Play, so a step that only looks big because angry users write more will shrink. It needs at least {MIN_FOR_WEIGHTS} stuck reviews.</p>
            <p className="body-md dim">Reviews are written about the app, so they say little about “Wait and decide”, where a friend puts off paying or nobody asks. A low number there means reviews can’t see it, not that it doesn’t happen.</p>
          </>
        )}
      </section>

      {r.evidence.length > 0 && (
        <section className="stack">
          <h2 className="h-lg">Read the comments behind it</h2>
          <Evidence quotes={r.evidence} steps={r.steps} />
        </section>
      )}

      <section className="stack">
        <h2 className="h-lg">Try it on your own comments</h2>
        <TryIt steps={r.steps} />
      </section>

      <section className="stack">
        <h2 className="h-lg">How it works, and where it can be wrong</h2>
        <ol className="list">
          <li><strong>Collect</strong> public posts without saving author names. Emails, phone numbers and UPI IDs are removed.</li>
          <li><strong>Filter</strong> out repeats and posts that aren’t about shared expenses.</li>
          <li><strong>Tag</strong> each post with AI: did settling work, at which step did it stop, and what got in the way. Each tag needs a quote, and a quote that isn’t in the post word for word is removed.</li>
          <li><strong>Count</strong> in code, not with AI, so the numbers can be repeated.</li>
          <li><strong>Check</strong> the AI against 20 comments labelled by a person before the AI saw them.</li>
        </ol>
        <div className="scroll">
          <table>
            <thead><tr><th>AI agreed with the person</th><th className="num">First try</th><th className="num">After stricter rules</th></tr></thead>
            <tbody>
              {([["relevant", "Is it about settling?"], ["outcome", "Works or stuck?"], ["step", "Which step?"]] as const).map(([k, name]) => (
                <tr key={k}><td>{name}</td><td className="num">{r.check.first[k].agree} of {r.check.first[k].n}</td><td className="num">{r.check.second[k].agree} of {r.check.second[k].n}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="body-md dim">The rules were changed after seeing the first try on these same 20 comments, so the second score is likely to flatter the AI.{r.limitsCounted && " Six of the person’s labels were also changed after seeing the AI’s answers, which flatters it more."}</p>
        <ul className="list">
          <li>Google Play doesn’t show a reviewer’s country, so those reviews aren’t only from India. The App Store reviews come from Apple’s India store, but iPhone users aren’t everyone in India.</li>
          <li>People who settle quickly rarely write about it. Interviews cover that gap better than reviews can.</li>
          <li>Posts and articles chosen by hand show that a reason exists, not how common it is, so they’re left out of the counts.</li>
        </ul>
        <p className="mono-sm dim">Student project. Not affiliated with Splitwise, Google Pay or PhonePe.</p>
      </section>
    </main>
  );
}
