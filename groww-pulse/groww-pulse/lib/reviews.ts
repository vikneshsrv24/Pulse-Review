import Papa from "papaparse";
import type { Review } from "./types";

// Reads the CSV made by get_groww_reviews.py (date, rating, review_text, ...).
export function parseReviews(csvText: string): Review[] {
  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
  });
  const rows = parsed.data;
  const reviews: Review[] = [];
  rows.forEach((row, i) => {
    const text = (row.review_text ?? row.content ?? row.text ?? "").trim();
    const rating = Number(row.rating ?? row.score);
    const date = (row.date ?? row.at ?? "").slice(0, 10);
    if (!text || !Number.isFinite(rating)) return;
    reviews.push({ id: i, date, rating, text });
  });
  return reviews;
}

// Keeps only the last N weeks, counted back from the newest review.
export function lastWeeks(reviews: Review[], weeks: number): Review[] {
  if (reviews.length === 0) return reviews;
  const newest = reviews.reduce((a, r) => (r.date > a ? r.date : a), reviews[0].date);
  const cutoff = new Date(newest);
  cutoff.setDate(cutoff.getDate() - weeks * 7);
  const cut = cutoff.toISOString().slice(0, 10);
  return reviews.filter((r) => r.date >= cut);
}

// Counts reviews that mention any of a theme's keywords. Counting is done in code, not by the AI,
// so the numbers are real and repeatable.
export function countKeywords(reviews: Review[], keywords: string[]) {
  const kws = keywords.map((k) => k.toLowerCase().trim()).filter((k) => k.length >= 3);
  const hits = reviews.filter((r) => {
    const t = r.text.toLowerCase();
    return kws.some((k) => t.includes(k));
  });
  const avg = hits.length ? hits.reduce((s, r) => s + r.rating, 0) / hits.length : 0;
  return { count: hits.length, avgRating: Math.round(avg * 100) / 100 };
}

export function wordCount(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length;
}
