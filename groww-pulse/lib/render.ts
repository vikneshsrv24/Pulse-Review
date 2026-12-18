import type { AnalysisResult, ApprovalPayload, Pulse, Quote, Theme } from "./types";

type PulseInput = {
  date: string;
  reviewWindow: { from: string; to: string; total: number; avgRating: number };
  themes: Theme[];
  quotes: Quote[];
  pulse: Pulse;
};

// The weekly pulse as Markdown. This exact text is what gets counted (<=250 words) and sent.
export function renderPulse(r: PulseInput): string {
  const top = r.themes.slice(0, 3);
  return [
    `# Groww Weekly Product Pulse (${r.date})`,
    `${r.reviewWindow.total} Play Store reviews, ${r.reviewWindow.from} to ${r.reviewWindow.to}. Avg rating ${r.reviewWindow.avgRating}.`,
    ``,
    `## Top themes`,
    ...top.map((t, i) => `${i + 1}. **${t.name}**: ${t.count} reviews, avg ${t.avgRating}★`),
    ``,
    r.pulse.summary,
    ``,
    `## What users say`,
    ...r.quotes.map((q) => `> "${q.text}" (${q.rating}★)`),
    ``,
    `## Key observation`,
    r.pulse.keyObservation,
    ``,
    `## Action ideas`,
    ...r.pulse.actions.map((a, i) => `${i + 1}. ${a}`),
  ].join("\n");
}

export function renderSupportSnippet(r: AnalysisResult): string {
  return [
    r.explainerTitle,
    ...r.explanationBullets.map((b) => `• ${b}`),
    ``,
    `Sources:`,
    ...r.sourceLinks.map((s) => `- ${s.title}: ${s.url}`),
    `Last checked: ${r.lastChecked}`,
  ].join("\n");
}

export function buildPayload(r: AnalysisResult): ApprovalPayload {
  const subject = `Weekly Product Pulse + Customer Clarification — ${r.date}`;
  const body = [
    `Hi team,`,
    ``,
    `Here is this week's product pulse from Groww Play Store reviews, plus a reusable support snippet for the most misunderstood charge.`,
    ``,
    `=== WEEKLY PRODUCT PULSE ===`,
    r.pulseMarkdown,
    ``,
    `=== SUPPORT SNIPPET: ${r.feeIssue.name.toUpperCase()} ===`,
    `(Copy and paste this for customers who ask about this charge.)`,
    ``,
    renderSupportSnippet(r),
    ``,
    `This draft was created after manual approval. It has not been sent.`,
  ].join("\n");

  return {
    date: r.date,
    top_themes: r.topThemes,
    weekly_pulse: r.pulseMarkdown,
    identified_fee_issue: r.feeIssue.name,
    explanation_bullets: r.explanationBullets,
    source_links: r.sourceLinks.map((s) => s.url),
    last_checked: r.lastChecked,
    email_subject: subject,
    email_body: body,
  };
}
