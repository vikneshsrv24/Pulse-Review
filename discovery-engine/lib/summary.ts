import type { CheckedTag, Item, Step } from "./types.ts";

// Splitwise's star ratings on Google Play, read on 24 Dec 2026. Written reviews are angrier than ratings:
// this is used to show what the picture looks like once each star level counts at its true size.
export const STORE_STARS: Record<number, number> = { 1: 24668, 2: 2737, 3: 4680, 4: 26788, 5: 136215 };

export type StepRow = { key: string; name: string; settled: number; stuck: number; stuckShare: number; stuckShareWeighted: number };

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : 0);

// Counts are done in code, never by the AI. Only store reviews are counted, because hand-picked posts
// and articles show that a reason exists, not how common it is.
export function summarise(items: Item[], tags: CheckedTag[], steps: Step[]) {
  const byId = new Map(items.map((i) => [i.id, i]));
  const rows = tags.flatMap((t) => {
    const item = byId.get(t.id);
    return item && item.rating !== null ? [{ t, item }] : [];
  });
  const perStar: Record<number, number> = {};
  for (const r of rows) perStar[r.item.rating!] = (perStar[r.item.rating!] ?? 0) + 1;
  const weight = (i: Item) => STORE_STARS[i.rating!] / perStar[i.rating!];

  const relevant = rows.filter((r) => r.t.relevant);
  const stuck = relevant.filter((r) => r.t.outcome === "stuck");
  const stuckWeight = stuck.reduce((s, r) => s + weight(r.item), 0);
  const journey: StepRow[] = [...steps, { key: "none", name: "No step fits", meaning: "" }].map((s) => {
    const here = stuck.filter((r) => r.t.step === s.key);
    return {
      key: s.key,
      name: s.name,
      settled: relevant.filter((r) => r.t.outcome === "settled" && r.t.step === s.key).length,
      stuck: here.length,
      stuckShare: pct(here.length, stuck.length),
      stuckShareWeighted: pct(here.reduce((n, r) => n + weight(r.item), 0), stuckWeight),
    };
  });
  const count = (o: string) => relevant.filter((r) => r.t.outcome === o).length;
  return {
    tagged: rows.length,
    relevant: relevant.length,
    pricingOnly: rows.filter((r) => !r.t.relevant && r.t.pricing).length,
    settled: count("settled"),
    stuck: stuck.length,
    unclear: count("unclear"),
    quotesRemoved: rows.filter(({ t }) => t.problems.includes("quote was not word for word")).length,
    journey,
  };
}
