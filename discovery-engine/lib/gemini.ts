import { checkTag, limitsArePricing } from "./check.ts";
import { responseSchema, systemPrompt, userPrompt } from "./prompt.ts";
import type { CheckedTag, Item, Step, Tag } from "./types.ts";

export const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class QuotaError extends Error {}

export async function askGemini(system: string, prompt: string, schema: object, retries = 3): Promise<unknown> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  // In the cloud workspace the key is added by the network layer, so a missing variable is not an error here.
  if (process.env.GEMINI_API_KEY) headers["x-goog-api-key"] = process.env.GEMINI_API_KEY;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 16384, responseMimeType: "application/json", responseSchema: schema },
      }),
    });
    if (res.ok) {
      const data = await res.json();
      return JSON.parse((data?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join(""));
    }
    const body = (await res.text()).slice(0, 300);
    if (![429, 500, 503].includes(res.status) || attempt >= retries) {
      throw res.status === 429 ? new QuotaError(body) : new Error(`Gemini error ${res.status}: ${body}`);
    }
    await sleep(5000 * 2 ** attempt);
  }
}

// Tags one batch. Posts the AI skipped come back in `missing`; they are never filled in.
export async function tagBatch(items: Pick<Item, "id" | "text">[], steps: Step[], retries = 3, countLimits = false) {
  const answer = (await askGemini(systemPrompt(steps, countLimits), userPrompt(items), responseSchema(steps), retries)) as { results?: Partial<Tag>[] };
  const byId = new Map((answer.results ?? []).map((r) => [r.id, r]));
  const tags: CheckedTag[] = [];
  const missing: string[] = [];
  for (const i of items) {
    const r = byId.get(i.id);
    if (r) tags.push(countLimits ? checkTag(r, i, steps) : limitsArePricing(checkTag(r, i, steps)));
    else missing.push(i.id);
  }
  return { tags, missing };
}
