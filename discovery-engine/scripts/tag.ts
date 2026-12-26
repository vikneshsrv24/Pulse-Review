// Step 3: the AI tags every kept post. Stops cleanly when the free daily limit is reached; run it again to carry on.
// Usage: npm run tag -- [how many posts at most]
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { QuotaError, tagBatch } from "../lib/gemini.ts";
import type { CheckedTag, Item, Step } from "../lib/types.ts";

const steps: Step[] = JSON.parse(readFileSync("config/steps.json", "utf8")).steps;
if (!steps.length) throw new Error("config/steps.json has no steps yet. They decide where each post is placed, so tagging can't start.");
const lines = <T>(f: string): T[] => (existsSync(f) ? readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);

const OUT = "data/tags.jsonl";
const done = new Set(lines<CheckedTag>(OUT).map((t) => t.id));
const golden = new Set(lines<Item>("data/golden-items.jsonl").map((i) => i.id));
const limit = Number(process.argv[2] ?? Infinity);
// The hand-labelled posts go first, so agreement can be checked before the rest is paid for in quota. Then newest first.
const todo = lines<Item>("data/items.jsonl").filter((i) => !done.has(i.id))
  .sort((a, b) => Number(golden.has(b.id)) - Number(golden.has(a.id)) || b.date.localeCompare(a.date)).slice(0, limit);

const SIZE = 20;
let count = 0;
for (let i = 0; i < todo.length; i += SIZE) {
  try {
    const { tags, missing } = await tagBatch(todo.slice(i, i + SIZE), steps);
    if (tags.length) appendFileSync(OUT, tags.map((t) => JSON.stringify(t)).join("\n") + "\n");
    count += tags.length;
    if (missing.length) console.log(`  the AI skipped ${missing.length} posts; they will be tried on the next run`);
  } catch (e) {
    if (e instanceof QuotaError) { console.log("Daily limit reached. Run this again later to carry on."); break; }
    if (e instanceof SyntaxError) { console.log("  one batch came back unreadable; it will be tried on the next run"); continue; }
    throw e;
  }
}
console.log(`Tagged ${count} now, ${done.size + count} in total, ${todo.length - count} left.`);
