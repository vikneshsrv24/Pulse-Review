// Step 3: the AI tags every kept post. Stops cleanly when the free daily limit is reached; run it again to carry on.
// Usage: npm run tag -- [how many posts at most]
//        npm run tag -- limits   re-reads only the posts set aside as pricing complaints, this time counting free
//                                limits as being stuck at "Split it", and saves them apart for a second report
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { QuotaError, tagBatch } from "../lib/gemini.ts";
import type { CheckedTag, Item, Step } from "../lib/types.ts";

const steps: Step[] = JSON.parse(readFileSync("config/steps.json", "utf8")).steps;
if (!steps.length) throw new Error("config/steps.json has no steps yet. They decide where each post is placed, so tagging can't start.");
const lines = <T>(f: string): T[] => (existsSync(f) ? readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);

const LIMITS = process.argv[2] === "limits";
const OUT = LIMITS ? "data/tags-limits-counted.jsonl" : "data/tags.jsonl";
const pricingOnly = new Set(lines<CheckedTag>("data/tags.jsonl").filter((t) => t.pricing && !t.relevant).map((t) => t.id));
const done = new Set(lines<CheckedTag>(OUT).map((t) => t.id));
const golden = new Set(lines<Item>("data/golden-items.jsonl").map((i) => i.id));
const limit = LIMITS ? Infinity : Number(process.argv[2] ?? Infinity);
// The hand-labelled posts go first, so agreement can be checked before the rest is paid for in quota. Then newest first.
const todo = lines<Item>("data/items.jsonl").filter((i) => !done.has(i.id) && (!LIMITS || pricingOnly.has(i.id)))
  .sort((a, b) => Number(golden.has(b.id)) - Number(golden.has(a.id)) || b.date.localeCompare(a.date)).slice(0, limit);

const SIZE = 20;
const AT_ONCE = 3; // batches sent side by side
let count = 0;
let stopped = false;
let next = 0;
async function worker() {
  while (!stopped && next < todo.length) {
    const batch = todo.slice(next, (next += SIZE));
    try {
      const { tags, missing } = await tagBatch(batch, steps, 3, LIMITS);
      if (tags.length) appendFileSync(OUT, tags.map((t) => JSON.stringify(t)).join("\n") + "\n");
      count += tags.length;
      if (missing.length) console.log(`  the AI skipped ${missing.length} posts; they will be tried on the next run`);
    } catch (e) {
      if (e instanceof QuotaError) { if (!stopped) console.log(`Google's limit was reached. Run this again later to carry on. ${e.message}`); stopped = true; }
      else if (e instanceof SyntaxError) console.log("  one batch came back unreadable; it will be tried on the next run");
      else if (e instanceof Error && /^Gemini error 50\d/.test(e.message)) console.log("  Google was busy; one batch will be tried on the next run");
      else { stopped = true; throw e; }
    }
  }
}
await Promise.all(Array.from({ length: AT_ONCE }, worker));
console.log(`Tagged ${count} now, ${done.size + count} in total, ${todo.length - count} left.`);
