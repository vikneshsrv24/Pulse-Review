import type { Item } from "./types.ts";

// Removes contact and payment details that people sometimes paste into public posts.
export function redact(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[email]")
    .replace(/\b[\w.-]{2,}@[a-z]{2,}\b/gi, "[upi id]")
    .replace(/(?:\+?91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g, "[phone]")
    .replace(/\b\d{9,18}\b/g, "[number]")
    .replace(/(^|\s)@[\w.]{3,}/g, "$1[user]")
    .replace(/\s+/g, " ")
    .trim();
}

export const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
export const norm = (s: string) =>
  s.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\s+/g, " ").trim();

export function dedupe(items: Item[]): Item[] {
  const ids = new Set<string>();
  const texts = new Set<string>();
  return items.filter((i) => {
    const key = `${i.product}|${norm(i.text)}`;
    if (ids.has(i.id) || texts.has(key)) return false;
    ids.add(i.id);
    texts.add(key);
    return true;
  });
}

// First gate, in code: is this about sharing an expense at all? It is deliberately loose, because the AI
// makes the final call. Splitwise is only for shared expenses, so any substantial post about it passes.
const SPLIT = /\bsplit(?!\s*second)|splitwise|share[d]? (?:expense|bill|cost|rent)|group (?:expense|payment|pay)|expense group|settle|settling|\bow(?:e|es|ed|ing)\b|pay(?:ing)? (?:me |us |him |her |them )?back|paid (?:me |him |her |them )?back|\b(?:room|flat|house)\s?mates?\b|group trip|divide.{0,20}(?:bill|expense)|udha+r|hisa+b|kharch|paise? (?:wapas|vapas|lauta)|उधार|हिसाब|खर्च|पैसे वापस/i;
const PEOPLE = /friend|group|trip|\b(?:room|flat|house)\s?mates?\b|colleague|partner|couple|family|everyone|each other|among|expense|bill|dost|yaar|दोस्त/i;

export function passesGate(i: Item): boolean {
  if (i.source === "article") return true;
  if (words(i.text) < 5) return false;
  if (i.product === "splitwise" && i.rating !== null) return true;
  return SPLIT.test(i.text) && PEOPLE.test(i.text);
}
