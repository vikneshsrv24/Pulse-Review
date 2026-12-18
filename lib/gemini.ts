// Calls the Gemini API with plain fetch (no SDK) and asks for JSON back.
// Two safety nets:
// 1. Busy errors (429/500/503) are retried up to 2 times, with a short wait.
// 2. Slightly broken JSON (trailing commas, ``` fences, extra text) is repaired. If it still
//    can't be read, Gemini is asked once more.

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function callOnce(prompt: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", maxOutputTokens: 8192 },
      }),
    });
    if (res.ok) {
      const data = await res.json();
      return data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
    }
    const body = await res.text();
    const busy = [429, 500, 503].includes(res.status);
    if (!busy || attempt === 2) throw new Error(`Gemini error ${res.status}: ${body.slice(0, 200)}`);
    await sleep(2000 * (attempt + 1));
  }
  throw new Error("Gemini did not answer");
}

// Repairs the most common ways a model breaks JSON.
export function parseLooseJson(text: string): unknown {
  let t = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start !== -1 && end > start) t = t.slice(start, end + 1);
  try {
    return JSON.parse(t);
  } catch {
    const fixed = t
      .replace(/,\s*([}\]])/g, "$1") // trailing commas
      .replace(/[\u201C\u201D]/g, '"') // curly quotes used as JSON quotes
      .replace(/\u0000/g, "");
    return JSON.parse(fixed);
  }
}

export async function askGemini(prompt: string): Promise<unknown> {
  const first = await callOnce(prompt);
  try {
    return parseLooseJson(first);
  } catch {
    const second = await callOnce(
      prompt + "\n\nIMPORTANT: Return ONE valid JSON object only. No trailing commas, no comments, no text outside the JSON."
    );
    return parseLooseJson(second);
  }
}
