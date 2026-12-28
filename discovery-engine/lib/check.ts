import { norm } from "./clean.ts";
import { GROUP_TYPES } from "./prompt.ts";
import type { CheckedTag, Item, Step, Tag } from "./types.ts";

// Never takes the AI's answer as it comes. Values off the lists are reset, and a quote that is not in the
// post word for word is removed. Every correction is noted, for the evidence log.
export function checkTag(raw: Partial<Tag>, item: Pick<Item, "id" | "text">, steps: Step[]): CheckedTag {
  const problems: string[] = [];
  const relevant = raw.relevant === true;
  function pick<T extends string>(field: string, value: unknown, allowed: readonly T[], fallback: T): T {
    if (!relevant) return fallback;
    if (allowed.includes(value as T)) return value as T;
    problems.push(`${field} was not on the list`);
    return fallback;
  }
  const quote = relevant ? String(raw.quote ?? "").trim() : "";
  const exact = quote !== "" && norm(item.text).includes(norm(quote));
  if (relevant && !exact) problems.push("quote was not word for word");
  return {
    id: item.id,
    relevant,
    pricing: raw.pricing === true,
    outcome: pick("outcome", raw.outcome, ["settled", "stuck", "unclear"] as const, "unclear"),
    step: pick("step", raw.step, [...steps.map((s) => s.key), "none"], "none"),
    reason: relevant ? String(raw.reason ?? "").trim() : "",
    group_type: pick("group_type", raw.group_type, GROUP_TYPES, "unclear"),
    writer: pick("writer", raw.writer, ["paid", "owes", "unclear"] as const, "unclear"),
    quote: exact ? quote : "",
    confidence: raw.confidence === "high" || raw.confidence === "medium" ? raw.confidence : "low",
    problems,
  };
}

// The AI doesn't follow the "limits are pricing" rule every time: the same review can get a different answer on another
// run. So the rule is applied here in code, and a limit complaint tagged as stuck at "Split it" is moved to pricing.
const LIMIT = /limit|per day|a day|daily|more than \w+|subscri|premium|paywall|\bpro\b|free (?:version|tier|plan)|\bwait\b|\bads?\b|advert/i;
export function limitsArePricing(t: CheckedTag): CheckedTag {
  if (!(t.relevant && t.pricing && t.outcome === "stuck" && t.step === "split" && LIMIT.test(`${t.reason} ${t.quote}`))) return t;
  return {
    ...t, relevant: false, outcome: "unclear", step: "none", reason: "", group_type: "unclear", writer: "unclear", quote: "",
    problems: [...t.problems, "limit complaint moved to pricing"],
  };
}
