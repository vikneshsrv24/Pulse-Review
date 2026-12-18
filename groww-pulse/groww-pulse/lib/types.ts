export type Review = {
  id: number;
  date: string;
  rating: number;
  text: string;
};

export type Theme = {
  name: string;
  description: string;
  keywords: string[];
  count: number;
  share: number; // % of all reviews
  avgRating: number;
};

export type Quote = {
  theme: string;
  text: string; // copied exactly from the CSV
  rating: number;
  date: string;
};

export type Pulse = {
  summary: string;
  keyObservation: string;
  actions: string[]; // exactly 3
};

export type FeeIssue = {
  name: string; // e.g. "Paying more than ₹20 per trade"
  whatUsersThink: string;
  evidenceCount: number;
  evidenceQuote: string; // exact text from a review
};

export type AnalysisResult = {
  mode: "ai" | "demo";
  date: string;
  reviewWindow: { from: string; to: string; total: number; avgRating: number };
  themes: Theme[]; // max 5, sorted by count
  topThemes: string[]; // top 3 names
  quotes: Quote[]; // 3
  pulse: Pulse;
  pulseMarkdown: string;
  pulseWordCount: number;
  feeIssue: FeeIssue;
  explainerTitle: string;
  explanationBullets: string[]; // max 6
  sourceLinks: { title: string; url: string }[];
  lastChecked: string;
  warnings: string[];
};

export type ApprovalPayload = {
  date: string;
  top_themes: string[];
  weekly_pulse: string;
  identified_fee_issue: string;
  explanation_bullets: string[];
  source_links: string[];
  last_checked: string;
  email_subject: string;
  email_body: string;
};
