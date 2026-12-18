import { askGemini } from "./gemini";
import { countKeywords, lastWeeks, wordCount } from "./reviews";
import { FEE_FACTS, LAST_CHECKED, SOURCE_LINKS } from "./feeFacts";
import { renderPulse } from "./render";
import type { AnalysisResult, Quote, Review, Theme } from "./types";

const WEEKS = 12;

function sample(reviews: Review[]): Review[] {
  // All 1-3 star reviews carry most of the signal; add an even spread of 4-5 star ones for balance.
  const low = reviews.filter((r) => r.rating <= 3);
  const high = reviews.filter((r) => r.rating >= 4);
  const step = Math.max(1, Math.floor(high.length / 300));
  const highSample = high.filter((_, i) => i % step === 0).slice(0, 300);
  return [...low.slice(0, 1200), ...highSample];
}

function asLines(reviews: Review[]): string {
  return reviews.map((r) => `[${r.id}|${r.rating}★] ${r.text.replace(/\s+/g, " ").slice(0, 350)}`).join("\n");
}

const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

// Makes sure every quote is copied word for word from a real review. If the AI changed the words,
// fall back to the opening words of the review it pointed at.
function verifyQuote(all: Review[], reviewId: number, text: string): { text: string; review?: Review; exact: boolean } {
  const byId = all.find((r) => r.id === reviewId);
  if (byId && norm(byId.text).includes(norm(text))) return { text: text.trim(), review: byId, exact: true };
  const anywhere = all.find((r) => norm(r.text).includes(norm(text)));
  if (anywhere) return { text: text.trim(), review: anywhere, exact: true };
  if (byId) {
    const words = byId.text.replace(/\s+/g, " ").trim().split(" ");
    return { text: words.slice(0, 30).join(" "), review: byId, exact: false };
  }
  return { text: "", exact: false };
}

// Keeps the rendered pulse at or under the word limit, cutting in this order:
// extra sentences in the summary, then in the key observation, then long quotes (shortened with "…",
// which marks words left out, so the quote stays true), then long action ideas.
function fitPulse(r: Parameters<typeof renderPulse>[0], limit: number) {
  const over = () => wordCount(renderPulse(r)) > limit;
  const sentences = (s: string) => s.match(/[^.!?]+[.!?]+|\S[^.!?]*$/g)?.map((x) => x.trim()) ?? [s];
  const shorten = (s: string, n: number) => {
    const w = s.split(/\s+/);
    return w.length > n ? w.slice(0, n).join(" ") + "…" : s;
  };
  for (const field of ["summary", "keyObservation"] as const) {
    let parts = sentences(r.pulse[field]);
    while (over() && parts.length > 1) {
      parts = parts.slice(0, -1);
      r.pulse[field] = parts.join(" ");
    }
  }
  for (const n of [22, 16]) {
    if (!over()) break;
    r.quotes = r.quotes.map((q) => ({ ...q, text: shorten(q.text, n) }));
  }
  for (const n of [16, 12]) {
    if (!over()) break;
    r.pulse.actions = r.pulse.actions.map((a) => shorten(a, n));
  }
  if (over()) r.pulse.summary = shorten(r.pulse.summary, 25);
}

type Step1 = {
  themes: { name: string; description: string; keywords: string[] }[];
  fee_issue: { name: string; what_users_think: string; keywords: string[]; evidence_review_id: number; evidence_text: string };
};

type Step2 = {
  quotes: { theme: string; review_id: number; exact_text: string }[];
  pulse: { summary: string; key_observation: string; actions: string[] };
  explainer_title: string;
  explanation_bullets: string[];
};

export async function analyzeWithAI(allReviews: Review[]): Promise<AnalysisResult> {
  const warnings: string[] = [];
  const reviews = lastWeeks(allReviews, WEEKS);
  const total = reviews.length;
  const avgRating = Math.round((reviews.reduce((s, r) => s + r.rating, 0) / total) * 100) / 100;
  const dates = reviews.map((r) => r.date).sort();

  // ---------- Step 1: cluster into themes + spot the fee confusion ----------
  const s1 = (await askGemini(`
You are a product analyst for Groww, an Indian investing app. Below are recent Play Store reviews
(format: [review_id|rating] text). Many are in Hindi or Hinglish.

TASK A - Group the complaints and requests into AT MOST 5 themes. Ignore generic praise like "good app".
For each theme give: name (max 6 words), description (max 20 words), and 10-20 lowercase keywords or word stems
that appear in matching reviews, including common misspellings and Hinglish (e.g. "brokrage", "charg", "hang").

TASK B - Find ONE fee or charge that users MISUNDERSTAND (they are confused or surprised by it, not only saying it is expensive).
Give: name (plain words, max 8 words), what_users_think (one sentence), 8-15 keywords, and one evidence review:
its review_id and a short piece of its text copied EXACTLY (max 25 words).

Return JSON only:
{"themes":[{"name":"","description":"","keywords":[""]}],
 "fee_issue":{"name":"","what_users_think":"","keywords":[""],"evidence_review_id":0,"evidence_text":""}}

REVIEWS:
${asLines(sample(reviews))}
`)) as Step1;

  // Count every theme in code across ALL reviews in the window
  let themes: Theme[] = (s1.themes ?? []).slice(0, 5).map((t) => {
    const c = countKeywords(reviews, t.keywords ?? []);
    return {
      name: t.name,
      description: t.description,
      keywords: t.keywords ?? [],
      count: c.count,
      share: Math.round((c.count / total) * 1000) / 10,
      avgRating: c.avgRating,
    };
  });
  themes = themes.sort((a, b) => b.count - a.count);
  const top3 = themes.slice(0, 3);
  const fee = s1.fee_issue;
  const feeCount = countKeywords(reviews, fee?.keywords ?? []).count;
  const feeQuote = verifyQuote(reviews, fee?.evidence_review_id, fee?.evidence_text ?? "");
  if (!feeQuote.exact) warnings.push("Fee evidence quote was not exact, so the review's opening words were used instead.");

  // ---------- Step 2: quotes, weekly pulse and fee explainer ----------
  const topReviews = reviews.filter(
    (r) => r.rating <= 3 && top3.some((t) => t.keywords.some((k) => k.length >= 3 && r.text.toLowerCase().includes(k.toLowerCase())))
  );

  const s2 = (await askGemini(`
You are a product analyst for Groww. Write for the internal product team and the support team.

TOP 3 THEMES (counted in code across ${total} reviews):
${top3.map((t, i) => `${i + 1}. ${t.name}: ${t.count} reviews (${t.share}%), avg ${t.avgRating} stars. ${t.description}`).join("\n")}

FEE CONFUSION FOUND IN REVIEWS: ${fee?.name}. Users think: ${fee?.what_users_think}

${FEE_FACTS}

TASKS:
1. quotes: pick exactly 3 user quotes, one per top theme, from the reviews below. Copy text EXACTLY as written,
   12-30 words, English or mostly English, no names or ticket numbers. Give theme, review_id and exact_text.
2. pulse: summary (max 45 words) of the top themes; key_observation (max 35 words) on what is going wrong or trending;
   actions: exactly 3 action ideas for the product team, each max 16 words, concrete. The whole pulse must stay under 250 words.
3. explainer_title (max 10 words) and explanation_bullets: at most 6 bullets explaining the fee clearly to a customer.
   Neutral, facts-only tone. Use ONLY the official facts above. No advice, no promises, no blame, no opinions.
   Each bullet max 30 words. Plain words a first-time investor understands.

Return JSON only:
{"quotes":[{"theme":"","review_id":0,"exact_text":""}],
 "pulse":{"summary":"","key_observation":"","actions":["","",""]},
 "explainer_title":"","explanation_bullets":[""]}

REVIEWS FOR QUOTES:
${asLines(topReviews.slice(0, 600))}
`)) as Step2;

  const quotes: Quote[] = [];
  for (const q of (s2.quotes ?? []).slice(0, 3)) {
    const v = verifyQuote(reviews, q.review_id, q.exact_text);
    if (!v.text || !v.review) continue;
    if (!v.exact) warnings.push(`Quote for "${q.theme}" was not exact, so the review's opening words were used.`);
    quotes.push({ theme: q.theme, text: v.text, rating: v.review.rating, date: v.review.date });
  }

  const pulse = {
    summary: s2.pulse?.summary ?? "",
    keyObservation: s2.pulse?.key_observation ?? "",
    actions: (s2.pulse?.actions ?? []).slice(0, 3),
  };
  const bullets = (s2.explanation_bullets ?? []).slice(0, 6);

  const date = new Date().toISOString().slice(0, 10);
  const base = {
    mode: "ai" as const,
    date,
    reviewWindow: { from: dates[0], to: dates[dates.length - 1], total, avgRating },
    themes,
    topThemes: top3.map((t) => t.name),
    quotes,
    pulse,
  };
  fitPulse(base, 250);
  const pulseMarkdown = renderPulse(base);
  const pulseWordCount = wordCount(pulseMarkdown);
  if (pulseWordCount > 250) warnings.push(`Weekly pulse is ${pulseWordCount} words, over the 250 limit.`);

  return {
    ...base,
    pulseMarkdown,
    pulseWordCount,
    feeIssue: {
      name: fee?.name ?? "",
      whatUsersThink: fee?.what_users_think ?? "",
      evidenceCount: feeCount,
      evidenceQuote: feeQuote.text,
    },
    explainerTitle: s2.explainer_title ?? fee?.name ?? "",
    explanationBullets: bullets,
    sourceLinks: SOURCE_LINKS,
    lastChecked: LAST_CHECKED,
    warnings,
  };
}
