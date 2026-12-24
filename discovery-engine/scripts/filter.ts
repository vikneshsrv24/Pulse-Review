// Step 2: remove duplicates, then keep only posts that could be about sharing an expense.
// Writes data/items.jsonl, the counts at each step, and a random sample of what was thrown away,
// so a person can check that the filter is not dropping useful posts.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dedupe, passesGate } from "../lib/clean.ts";
import type { Item } from "../lib/types.ts";

const read = (f: string) => (existsSync(f) ? readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as Item) : []);
const raw: Item[] = [
  ...readdirSync("data/raw").filter((f) => f.endsWith(".jsonl")).flatMap((f) => read(`data/raw/${f}`)),
  ...read("data/articles.jsonl"), // short quotes picked by hand from public pages
  ...read("data/pasted.jsonl"), // posts a person chose and pasted in
];
const unique = dedupe(raw);
const kept = unique.filter(passesGate);
const dropped = unique.filter((i) => !passesGate(i));

const counts: Record<string, { collected: number; unique: number; kept: number }> = {};
const tally = (items: Item[], step: "collected" | "unique" | "kept") => {
  for (const i of items) {
    const c = (counts[`${i.source}/${i.product}`] ??= { collected: 0, unique: 0, kept: 0 });
    c[step]++;
  }
};
tally(raw, "collected"); tally(unique, "unique"); tally(kept, "kept");

// Fixed order that looks random but is the same on every run.
const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const sample = [...dropped].sort((a, b) => hash(a.id) - hash(b.id)).slice(0, 100);

const jsonl = (items: Item[]) => items.map((i) => JSON.stringify(i)).join("\n") + "\n";
writeFileSync("data/items.jsonl", jsonl(kept));
writeFileSync("data/dropped-sample.jsonl", jsonl(sample));
writeFileSync("data/counts.json", JSON.stringify(counts, null, 2) + "\n");
console.table(counts);
