import { test } from "node:test";
import assert from "node:assert/strict";
import { agreement } from "./agreement.ts";
import { checkTag, limitsArePricing } from "./check.ts";
import { responseSchema, systemPrompt } from "./prompt.ts";
import { summarise } from "./summary.ts";
import type { CheckedTag, Item, Step } from "./types.ts";

const steps: Step[] = [{ key: "a", name: "First", meaning: "m1" }, { key: "b", name: "Second", meaning: "m2" }];
const item = (id: string, rating: number | null = 1): Item =>
  ({ id, source: "play_store", product: "splitwise", date: "", rating, text: "My friends never pay  on time", url: "" });
const good = { relevant: true, pricing: false, outcome: "stuck", step: "b", reason: "late", group_type: "friends", writer: "paid", quote: "never pay on time", confidence: "high" } as const;

test("a sound answer passes unchanged", () => {
  const t = checkTag(good, item("1"), steps);
  assert.deepEqual([t.step, t.quote, t.problems], ["b", "never pay on time", []]);
});
test("invented quotes and unknown values are removed and noted", () => {
  const t = checkTag({ ...good, step: "zzz", quote: "friends always cheat me" }, item("1"), steps);
  assert.deepEqual([t.step, t.quote, t.problems.length], ["none", "", 2]);
});
test("an off-topic post carries no other values", () => {
  const t = checkTag({ ...good, relevant: false }, item("1"), steps);
  assert.deepEqual([t.outcome, t.step, t.reason, t.quote, t.problems.length], ["unclear", "none", "", "", 0]);
});
test("steps reach the prompt and the answer format", () => {
  assert.match(systemPrompt(steps), /2\. b: Second\. m2/);
  assert.match(JSON.stringify(responseSchema(steps)), /"enum":\["a","b","none"\]/);
});
test("summary counts only store reviews and weights by true star share", () => {
  const items = [item("1", 1), item("2", 1), item("3", 5), item("4", null)];
  const tag = (id: string, step: string, outcome = "stuck") => ({ ...good, id, step, outcome, problems: [] }) as CheckedTag;
  const s = summarise(items, [tag("1", "a"), tag("2", "a"), tag("3", "b"), tag("4", "b")], steps);
  assert.equal(s.stuck, 3);
  assert.equal(s.journey[0].stuckShare, 66.7);
  assert.equal(s.journey[0].stuckShareWeighted, 15.3); // 24668 / (24668 + 136215)
});
test("agreement beyond chance", () => {
  assert.deepEqual(agreement([["x", "x"], ["y", "y"], ["x", "y"], ["y", "y"]]), { n: 4, agree: 3, percent: 75, kappa: 0.5 });
});
test("a limit complaint counts as pricing, but a real adding problem stays", () => {
  const limit = { ...good, id: "1", pricing: true, step: "split", reason: "daily expense limit", quote: "only 3 expenses per day", problems: [] } as CheckedTag;
  assert.equal(limitsArePricing(limit).relevant, false);
  assert.equal(limitsArePricing({ ...limit, reason: "cannot add members", quote: "it does not support members" }).relevant, true);
  assert.equal(limitsArePricing({ ...limit, step: "pay_back" }).relevant, true);
});
