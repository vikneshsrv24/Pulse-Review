import { redact } from "./clean.ts";
import type { Item, Source } from "./types.ts";

// Reads posts pasted by hand: link, date, then the text. Posts are separated by a line with only "---".
export function parsePasted(raw: string): Item[] {
  return raw.split(/^\s*---\s*$/m).map((b) => b.trim()).filter(Boolean).map((block, n) => {
    const [link = "", date = "", ...rest] = block.split("\n").map((l) => l.trim());
    const text = redact(rest.join(" "));
    if (!/^https?:\/\//.test(link)) throw new Error(`Post ${n + 1}: the first line must be the link`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Post ${n + 1}: the second line must be the date, like 2026-11-02`);
    if (!text) throw new Error(`Post ${n + 1}: the text is missing`);
    const source: Source = /(^|\.)reddit\.com$/.test(new URL(link).hostname) ? "reddit" : "article";
    const product = /splitwise/i.test(text) ? "splitwise" : /g(oogle)?\s?pay/i.test(text) ? "gpay" : /phone\s?pe/i.test(text) ? "phonepe" : "general";
    return { id: `pasted-${link.replace(/^https?:\/\/(www\.)?/, "").replace(/\W+/g, "-").replace(/-$/, "")}`, source, product, date, rating: null, text, url: link };
  });
}
