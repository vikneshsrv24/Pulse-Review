const hits = new Map<string, number[]>();

// Allows `limit` calls an hour per visitor. Memory is per server instance, so this is a speed bump;
// the free Gemini key, with no billing attached, is what stops surprise costs.
export function rateLimited(req: Request, limit: number): boolean {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > limit;
}
