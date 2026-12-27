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
