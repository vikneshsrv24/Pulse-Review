// Step 5: how often the AI agreed with the hand labels, and every place where it didn't.
// golden-labels-original.jsonl is the first version and is never edited. golden-labels.jsonl holds later corrections.
import { readFileSync } from "node:fs";
import { agreement } from "../lib/agreement.ts";
import type { CheckedTag, Item } from "../lib/types.ts";

type Label = { id: string; relevant: boolean; outcome: string; step: string; reason: string; sure: boolean };
const lines = <T>(f: string): T[] => readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const items = new Map(lines<Item>("data/golden-items.jsonl").map((i) => [i.id, i]));
const tags = new Map(lines<CheckedTag>("data/tags.jsonl").map((t) => [t.id, t]));

for (const file of ["data/golden-labels-original.jsonl", "data/golden-labels.jsonl"]) {
  const pairs = lines<Label>(file).flatMap((l) => (tags.has(l.id) ? [{ l, t: tags.get(l.id)! }] : []));
  console.log(`\n${file}: ${pairs.length} compared`);
  for (const field of ["relevant", "outcome", "step"] as const) {
    const a = agreement(pairs.map(({ l, t }) => [String(l[field]), String(t[field])]));
    console.log(`  ${field}: ${a.agree} of ${a.n} (${a.percent}%), kappa ${a.kappa}`);
  }
  for (const { l, t } of pairs) {
    const diff = (["relevant", "outcome", "step"] as const).filter((f) => l[f] !== t[f]);
    if (diff.length) console.log(`  - ${items.get(l.id)!.text.slice(0, 90)}\n    ${diff.map((f) => `${f}: person ${l[f]}, AI ${t[f]}`).join("; ")}`);
  }
}
