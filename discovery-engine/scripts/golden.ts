// Picks the comments a person labels by hand. Nothing here is labelled by AI.
// The pick is random within groups, so it includes good and bad outcomes, and some posts that are off topic.
import { readFileSync, writeFileSync } from "node:fs";
import { words } from "../lib/clean.ts";
import type { Item } from "../lib/types.ts";

// Only recent posts, so nobody labels a problem that an app update has already fixed.
const SINCE = "2026-06-26";
const MONEY = /\bsettl|\bow(?:e|es|ed|ing)\b|pa(?:y|id) (?:me |us |them |him |her |you )?back|remind|awkward|balance|simplif/i;
const items: Item[] = readFileSync("data/items.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));
const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const pool = items.filter((i) => i.source === "play_store" && i.product === "splitwise" && i.date >= SINCE && words(i.text) >= 12 && words(i.text) <= 90)
  .sort((a, b) => hash(a.id) - hash(b.id));

const about = (i: Item) => MONEY.test(i.text);
const groups: [number, (i: Item) => boolean][] = [
  [7, (i) => about(i) && i.rating! <= 2],
  [3, (i) => about(i) && i.rating === 3],
  [6, (i) => about(i) && i.rating! >= 4],
  [2, (i) => !about(i) && i.rating! <= 2],
  [2, (i) => !about(i) && i.rating! >= 4],
];
const picked = groups.flatMap(([n, test]) => pool.filter(test).slice(0, n)).sort((a, b) => hash(b.id + "x") - hash(a.id + "x"));
writeFileSync("data/golden-items.jsonl", picked.map((i) => JSON.stringify(i)).join("\n") + "\n");
picked.forEach((i, n) => console.log(`${n + 1}. ${i.date} [${i.rating}] ${i.text}`));
