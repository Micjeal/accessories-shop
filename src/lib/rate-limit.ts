import { prisma } from "@/lib/db";

type Entry = { count: number; resetAt: number };

// In-memory fallback used only if the durable store is unreachable.
const buckets = new Map<string, Entry>();

function memoryRateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true as const, remaining: limit - 1, retryAfterMs: 0 };
  }
  if (existing.count >= limit) {
    return { ok: false as const, remaining: 0, retryAfterMs: Math.max(0, existing.resetAt - now) };
  }
  existing.count += 1;
  return { ok: true as const, remaining: Math.max(0, limit - existing.count), retryAfterMs: 0 };
}

/**
 * Durable (DB-backed) fixed-window rate limiter. Falls back to an in-memory
 * bucket if the database is unavailable so auth endpoints never hard-fail.
 */
export async function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  try {
    const existing = await prisma.rateLimitBucket.findUnique({ where: { key } });
    if (!existing || existing.resetAt.getTime() <= now) {
      const resetAt = new Date(now + windowMs);
      await prisma.rateLimitBucket.upsert({
        where: { key },
        create: { key, count: 1, resetAt },
        update: { count: 1, resetAt },
      });
      return { ok: true as const, remaining: limit - 1, retryAfterMs: 0 };
    }
    if (existing.count >= limit) {
      return {
        ok: false as const,
        remaining: 0,
        retryAfterMs: Math.max(0, existing.resetAt.getTime() - now),
      };
    }
    const updated = await prisma.rateLimitBucket.update({
      where: { key },
      data: { count: { increment: 1 } },
      select: { count: true },
    });
    return {
      ok: true as const,
      remaining: Math.max(0, limit - updated.count),
      retryAfterMs: 0,
    };
  } catch {
    return memoryRateLimit(key, limit, windowMs);
  }
}

export function getClientIp(request: Request) {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip") || "unknown";
}
