// Step 4: count the tags and write what the website shows. The website only gets what is in this file.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { agreement } from "../lib/agreement.ts";
import { limitsArePricing } from "../lib/check.ts";
import { summarise } from "../lib/summary.ts";
import type { CheckedTag, Item, Step } from "../lib/types.ts";

const lines = <T>(f: string): T[] => (existsSync(f) ? readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
const items = lines<Item>("data/items.jsonl");
const steps: Step[] = JSON.parse(readFileSync("config/steps.json", "utf8")).steps;
// "limits" publishes the second report, where a free limit that stops people adding expenses counts as stuck at "Split it".
const LIMITS = process.argv[2] === "limits";
const reread = new Map(lines<CheckedTag>("data/tags-limits-counted.jsonl").map((t) => [t.id, t]));
const apply = (list: CheckedTag[]) => list.map((t) => (LIMITS ? reread.get(t.id) ?? t : limitsArePricing(t)));
const tags = apply(lines<CheckedTag>("data/tags.jsonl"));
const byId = new Map(items.map((i) => [i.id, i]));
const counts = JSON.parse(readFileSync("data/counts.json", "utf8")) as Record<string, { collected: number; unique: number; kept: number }>;

// Recent reviews are the main result, because an old complaint may already be fixed. Older ones are shown apart.
const SINCE = "2026-06-26";
const splitwise = items.filter((i) => i.product === "splitwise" && i.source === "play_store");
// Side finding in Report 1: how many recent reviews say a free limit stopped them adding an expense.
const isBlocked = (t: CheckedTag) => t.relevant && t.outcome === "stuck" && t.step === "split";
const strictIds = new Set(tags.filter((t) => !t.relevant).map((t) => t.id));
const blocked = lines<CheckedTag>("data/tags.jsonl").map((t) => reread.get(t.id) ?? t).filter((t) => strictIds.has(t.id) && isBlocked(t));
const blockedByLimits = splitwise.filter((i) => i.date >= SINCE && blocked.some((t) => t.id === i.id)).length;
const summary = tags.length ? {
  since: SINCE,
  blockedByLimits,
  recent: summarise(splitwise.filter((i) => i.date >= SINCE), tags, steps),
  // The India App Store. Apple only gives the newest 500, so all of them are used, not just the last 6 months.
  india: summarise(items.filter((i) => i.product === "splitwise" && i.source === "app_store"), tags, steps),
  indiaFrom: items.filter((i) => i.product === "splitwise" && i.source === "app_store").map((i) => i.date).sort()[0],
  older: summarise(splitwise.filter((i) => i.date < SINCE), tags, steps),
} : null;

type Label = Pick<CheckedTag, "id" | "relevant" | "outcome" | "step">;
const labels = lines<Label>(LIMITS ? "data/golden-labels-report-2.jsonl" : "data/golden-labels.jsonl");
const score = (list: CheckedTag[]) => {
  const ai = new Map(list.map((t) => [t.id, t]));
  return Object.fromEntries((["relevant", "outcome", "step"] as const).map((f) =>
    [f, agreement(labels.filter((l) => ai.has(l.id)).map((l) => [String(l[f]), String(ai.get(l.id)![f])]))]));
};
const check = { first: score(lines("data/golden-ai-run-1.jsonl")), second: score(apply(lines("data/golden-ai-run-2.jsonl"))) };

const evidence = tags.filter((t) => t.relevant && t.quote && t.confidence !== "low" && byId.has(t.id)).map((t) => {
  const i = byId.get(t.id)!;
  return { quote: t.quote, reason: t.reason, outcome: t.outcome, step: t.step, group: t.group_type, source: i.source, product: i.product, date: i.date, rating: i.rating, url: i.url };
}).sort((a, b) => b.date.localeCompare(a.date));
mkdirSync("public/data", { recursive: true });
writeFileSync("public/data/results.json", JSON.stringify({
  updated: new Date().toISOString().slice(0, 10), counts, steps, limitsCounted: LIMITS, summary, check, evidence,
}));
console.log(`Published ${tags.length} tags and ${evidence.length} quotes.`);
