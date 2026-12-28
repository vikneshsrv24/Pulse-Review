// Adds hand-picked posts to data/pasted.jsonl. Usage: npm run paste -- posts.txt
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parsePasted } from "../lib/paste.ts";
import type { Item } from "../lib/types.ts";

const file = process.argv[2];
if (!file) throw new Error("Usage: npm run paste -- posts.txt");
const out = "data/pasted.jsonl";
const old: Item[] = existsSync(out) ? readFileSync(out, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
const fresh = parsePasted(readFileSync(file, "utf8"));
const all = new Map([...old, ...fresh].map((i) => [i.id, i]));
writeFileSync(out, [...all.values()].map((i) => JSON.stringify(i)).join("\n") + "\n");
console.log(`Added ${all.size - old.length} new, ${all.size} in total.`);
