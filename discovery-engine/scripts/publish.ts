// Step 4: count the tags and write what the website shows. The website only gets what is in this file.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { summarise } from "../lib/summary.ts";
import type { CheckedTag, Item, Step } from "../lib/types.ts";

const lines = <T>(f: string): T[] => (existsSync(f) ? readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
const items = lines<Item>("data/items.jsonl");
const steps: Step[] = JSON.parse(readFileSync("config/steps.json", "utf8")).steps;
const tags = lines<CheckedTag>("data/tags.jsonl");
const byId = new Map(items.map((i) => [i.id, i]));
const counts = JSON.parse(readFileSync("data/counts.json", "utf8")) as Record<string, { collected: number; unique: number; kept: number }>;

const evidence = tags.filter((t) => t.relevant && t.quote && t.confidence !== "low" && byId.has(t.id)).map((t) => {
  const i = byId.get(t.id)!;
  return { quote: t.quote, reason: t.reason, outcome: t.outcome, step: t.step, group: t.group_type, source: i.source, product: i.product, date: i.date, rating: i.rating, url: i.url };
});
mkdirSync("public/data", { recursive: true });
writeFileSync("public/data/results.json", JSON.stringify({
  updated: new Date().toISOString().slice(0, 10), counts, steps, summary: tags.length ? summarise(items, tags, steps) : null, evidence,
}));
console.log(`Published ${tags.length} tags and ${evidence.length} quotes.`);
