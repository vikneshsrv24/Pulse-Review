import { timingSafeEqual } from "crypto";

// Protects the public deployment.
// - Keys (GEMINI_API_KEY, MAKE_WEBHOOK_URL) only live on the server. The browser never sees them.
// - Live AI runs and real Doc/Gmail actions need the owner passcode (APP_PASSCODE).
//   Visitors without it still see the full demo: saved results and a simulated approval.
// - A simple per-visitor rate limit stops someone hammering the API.

export function passcodeOk(provided: string | undefined | null): boolean {
  const expected = process.env.APP_PASSCODE;
  if (!expected) return true; // no passcode set (local development): everything is allowed
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const hits = new Map<string, number[]>();

// Allows `limit` calls per `windowMs` per visitor and route. Memory is per server instance,
// so it is a speed bump, not a wall. The passcode is the real protection.
export function rateLimited(req: Request, route: string, limit: number, windowMs = 60 * 60 * 1000): boolean {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const key = `${route}:${ip}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(key, recent);
  return recent.length > limit;
}

export const MAX_CSV_BYTES = 2_000_000; // about 15,000 reviews
